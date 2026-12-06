import { Module } from '@nestjs/common';
import { ChargesController } from './charges.controller.js';

@Module({
  controllers: [ChargesController],
})
export class ChargesModule {}
