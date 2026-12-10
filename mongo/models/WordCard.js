const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now }
});

const progressSchema = new mongoose.Schema({
  repetitions: { type: Number, default: 0, min: 0 },
  ease: { type: Number, default: 2.5, min: 1.3 },
  lastReviewed: { type: Date, default: null },
  status: {
    type: String,
    enum: ['new', 'learning', 'review', 'mastered'],
    default: 'new'
  }
}, { _id: false });

const conjugationSchema = new mongoose.Schema({
  je: String,
  tu: String,
  il: String,
  nous: String,
  vous: String,
  ils: String
}, { _id: false });

const wordCardSchema = new mongoose.Schema({
  word: { type: String, required: true, trim: true },
  translation: { type: String, required: true, trim: true },
  language: { type: String, required: true, trim: true },
  partOfSpeech: { type: String, default: 'noun' },
  example: { type: String, default: '' },
  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard'],
    default: 'medium'
  },
  tags: { type: [String], default: [] },
  conjugation: { type: conjugationSchema, default: null },
  progress: { type: progressSchema, default: () => ({}) },
  notes: { type: [noteSchema], default: [] }
}, { timestamps: true });

wordCardSchema.index({ word: 1, language: 1 }, { unique: true });
wordCardSchema.index({ tags: 1 });

wordCardSchema.methods.addNote = function addNote(text) {
  this.notes.push({ text });
  return this.save();
};

wordCardSchema.statics.findByTag = function findByTag(tag) {
  return this.find({ tags: tag });
};

module.exports = mongoose.model('WordCard', wordCardSchema);
