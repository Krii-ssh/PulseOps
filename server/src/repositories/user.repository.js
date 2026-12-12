import { User } from '../models/User.js';

export const userRepository = {
  findByEmail(email) {
    return User.findOne({ email }).lean();
  },

  findByEmailWithPassword(email) {
    return User.findOne({ email }).select('+passwordHash');
  },

  findById(id) {
    return User.findById(id).lean();
  },

  create(data) {
    return User.create(data);
  },

  ensureSeedUser(data) {
    return User.findOneAndUpdate(
      { email: data.email },
      { $setOnInsert: data },
      { upsert: true, new: true }
    ).lean();
  },
};
