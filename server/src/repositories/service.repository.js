import { Service } from '../models/Service.js';

export const serviceRepository = {
  findAll(filters = {}) {
    return Service.find(filters).sort({ name: 1 }).lean();
  },

  findById(id) {
    return Service.findById(id).lean();
  },

  create(data) {
    return Service.create(data);
  },

  ensureSeedService(data) {
    return Service.findOneAndUpdate(
      { slug: data.slug },
      { $setOnInsert: data },
      { upsert: true, new: true }
    ).lean();
  },

  updateById(id, data) {
    return Service.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    }).lean();
  },

  updateStatus(id, status) {
    return Service.findByIdAndUpdate(id, { status }, { new: true }).lean();
  },
};
