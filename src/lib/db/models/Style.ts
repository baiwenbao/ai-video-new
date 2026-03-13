import mongoose, { Schema, Document } from 'mongoose';

export type StyleCategory = 
  | 'anime'        // 日系动画
  | 'manhwa'       // 韩漫厚涂
  | 'xianxia'      // 国漫玄幻
  | 'new_chinese'  // 新国潮
  | 'comic'        // 美漫
  | 'realistic';   // 写实

export interface IStyle extends Document {
  name: string;
  description: string;
  category: StyleCategory;
  thumbnail?: string;
  promptConfig: {
    positive: string;
    negative: string;
    seed?: number;
    guidanceScale?: number;
  };
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const StylePromptConfigSchema = new Schema({
  positive: { type: String, required: true },
  negative: { type: String, default: '' },
  seed: Number,
  guidanceScale: { type: Number, default: 7.5 },
}, { _id: false });

const StyleSchema = new Schema<IStyle>(
  {
    name: {
      type: String,
      required: [true, '风格名称是必需的'],
      trim: true,
      maxlength: [50, '风格名称不能超过50个字符'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, '描述不能超过200个字符'],
    },
    category: {
      type: String,
      enum: ['anime', 'manhwa', 'xianxia', 'new_chinese', 'comic', 'realistic'],
      required: true,
    },
    thumbnail: String,
    promptConfig: {
      type: StylePromptConfigSchema,
      required: true,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

StyleSchema.index({ category: 1 });
StyleSchema.index({ isDefault: 1 });

export const Style = mongoose.models.Style || mongoose.model<IStyle>('Style', StyleSchema);
