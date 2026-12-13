import { Module } from '@nestjs/common';
import { OlostepModule } from '../olostep/olostep.module';
import { MinerController } from './miner.controller';
import { MinerService } from './miner.service';

@Module({
  imports: [OlostepModule],
  controllers: [MinerController],
  providers: [MinerService],
})
export class MinerModule {}
