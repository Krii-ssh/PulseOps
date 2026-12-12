import mongoose from 'mongoose';
import { Incident } from '../models/Incident.js';

const incidentPopulations = [
  { path: 'serviceId' },
  { path: 'reporterId', select: 'name email role' },
  { path: 'assigneeId', select: 'name email role' },
  { path: 'runbookId' },
  { path: 'timeline.actorId', select: 'name email role' },
];

const activeStatuses = ['OPEN', 'INVESTIGATING', 'MITIGATED'];

export const incidentRepository = {
  async findAll({ status, severity, serviceId, q, page, limit }) {
    const filter = {};
    if (status) filter.status = status;
    if (severity) filter.severity = severity;
    if (serviceId) filter.serviceId = serviceId;
    if (q) filter.$text = { $search: q };

    const [incidents, total] = await Promise.all([
      Incident.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({ path: 'serviceId', select: 'name slug' })
        .populate({ path: 'assigneeId', select: 'name email role' })
        .lean(),
      Incident.countDocuments(filter),
    ]);

    return { incidents, total };
  },

  findById(id) {
    return Incident.findById(id).lean();
  },

  findByIdPopulated(id) {
    return Incident.findById(id).populate(incidentPopulations).lean();
  },

  create(data) {
    return Incident.create(data);
  },

  upsertSeedIncident(data) {
    return Incident.findOneAndUpdate(
      { title: data.title, serviceId: data.serviceId },
      { $set: data },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
        timestamps: false,
      }
    ).lean();
  },

  getAnalytics() {
    return Incident.aggregate([
      {
        $facet: {
          countsByStatus: [
            { $group: { _id: '$status', count: { $sum: 1 } } },
          ],
          activeBySeverity: [
            { $match: { status: { $in: activeStatuses } } },
            { $group: { _id: '$severity', count: { $sum: 1 } } },
          ],
          mttrOverall: [
            {
              $match: {
                status: 'RESOLVED',
                resolutionMinutes: { $type: 'number' },
              },
            },
            { $group: { _id: null, averageMinutes: { $avg: '$resolutionMinutes' } } },
          ],
          mttrBySeverity: [
            {
              $match: {
                status: 'RESOLVED',
                resolutionMinutes: { $type: 'number' },
              },
            },
            {
              $group: {
                _id: '$severity',
                averageMinutes: { $avg: '$resolutionMinutes' },
              },
            },
          ],
          byService: [
            {
              $lookup: {
                from: 'services',
                localField: 'serviceId',
                foreignField: '_id',
                as: 'service',
              },
            },
            { $unwind: '$service' },
            {
              $group: {
                _id: '$service._id',
                name: { $first: '$service.name' },
                status: { $first: '$service.status' },
                totalIncidents: { $sum: 1 },
                activeIncidents: {
                  $sum: { $cond: [{ $in: ['$status', activeStatuses] }, 1, 0] },
                },
                avgMttrMinutes: {
                  $avg: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ['$status', 'RESOLVED'] },
                          { $isNumber: '$resolutionMinutes' },
                        ],
                      },
                      '$resolutionMinutes',
                      null,
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    ]);
  },

  findRecentActive(limit = 5) {
    return Incident.find({ status: { $in: activeStatuses } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate({ path: 'serviceId', select: 'name slug status' })
      .lean();
  },

  updateStatus(id, expectedStatus, data, timelineEntry) {
    return Incident.findOneAndUpdate(
      { _id: id, status: expectedStatus },
      { $set: data, $push: { timeline: timelineEntry } },
      { new: true, runValidators: true }
    ).lean();
  },

  addTimelineEntry(id, entry) {
    return Incident.findByIdAndUpdate(
      id,
      { $push: { timeline: entry } },
      { new: true, runValidators: true }
    ).lean();
  },

  assign(id, assigneeId) {
    return Incident.findByIdAndUpdate(
      id,
      { $set: { assigneeId } },
      { new: true, runValidators: true }
    ).lean();
  },

  clearRunbookReference(runbookId) {
    return Incident.updateMany({ runbookId }, { $unset: { runbookId: 1 } });
  },

  async getServiceHealthSignals(serviceId) {
    const [signals] = await Incident.aggregate([
      {
        $match: {
          serviceId: new mongoose.Types.ObjectId(serviceId),
          $or: [
            { status: { $in: ['OPEN', 'INVESTIGATING'] } },
            { status: 'MITIGATED' },
          ],
        },
      },
      {
        $group: {
          _id: null,
          hasOpenP1: {
            $max: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$severity', 'P1'] },
                    { $in: ['$status', ['OPEN', 'INVESTIGATING']] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          hasDegradedIncident: { $max: 1 },
        },
      },
    ]);

    if (!signals) return { hasOpenP1: false, hasDegradedIncident: false };
    return {
      hasOpenP1: Boolean(signals.hasOpenP1),
      hasDegradedIncident: Boolean(signals.hasDegradedIncident),
    };
  },
};
