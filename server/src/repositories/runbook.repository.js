import { Runbook } from '../models/Runbook.js';

export const runbookRepository = {
  findAll({ serviceId, q } = {}) {
    const filter = {};
    if (serviceId) filter.serviceId = serviceId;
    if (q) filter.$text = { $search: q };
    return Runbook.find(filter).sort({ updatedAt: -1 }).lean();
  },

  findById(id) {
    return Runbook.findById(id).lean();
  },

  create(data) {
    return Runbook.create(data);
  },

  updateById(id, data) {
    return Runbook.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    }).lean();
  },

  deleteById(id) {
    return Runbook.findByIdAndDelete(id).lean();
  },
};
