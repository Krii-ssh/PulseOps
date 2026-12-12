import mongoose from 'mongoose';
import { Incident } from '../models/Incident.js';

const incidentPopulations = [
  { path: 'serviceId' },
  { path: 'reporterId', select: 'name email role' },
  { path: 'assigneeId', select: 'name email role' },
  { path: 'runbookId' },
  { path: 'timeline.actorId', select: 'name email role' },
];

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
