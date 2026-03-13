import { Style, IStyle } from '../models/Style';
import { BaseRepository } from './BaseRepository';

export class StyleRepository extends BaseRepository<IStyle, IStyle> {
  constructor() {
    super(
      Style,
      (doc) => doc,
      (input) => input as Partial<IStyle>
    );
  }

  protected getResourceName(): string {
    return 'Style';
  }

  async findByCategory(category: string): Promise<IStyle[]> {
    return this.model.find({ category }).exec();
  }

  async findDefault(): Promise<IStyle | null> {
    return this.model.findOne({ isDefault: true }).exec();
  }

  async setDefault(id: string): Promise<IStyle | null> {
    await this.model.updateMany({}, { isDefault: false }).exec();
    return this.model.findByIdAndUpdate(id, { isDefault: true }, { new: true }).exec();
  }
}

export const styleRepository = new StyleRepository();
