import {
  Body,
  Controller,
  Get,
  Headers,
  MessageEvent,
  Param,
  Post,
  Query,
  Res,
  Sse,
} from '@nestjs/common';
import { Response } from 'express';
import { Observable } from 'rxjs';
import { MineRequestDto } from './dto/mine-request.dto';
import { MinerService } from './miner.service';

@Controller('api')
export class MinerController {
  constructor(private readonly minerService: MinerService) {}

  @Get('health')
  health() {
    return {
      status: 'ok',
      olostepConfigured: Boolean(process.env.OLOSTEP_API_KEY?.trim()),
    };
  }

  @Post('mine')
  startMine(
    @Body() dto: MineRequestDto,
    @Headers('x-olostep-api-key') headerApiKey?: string,
  ) {
    const apiKey = dto.apiKey?.trim() || headerApiKey?.trim();
    return this.minerService.startMining({
      ...dto,
      apiKey,
    });
  }

  @Sse('mine/:jobId/stream')
  stream(@Param('jobId') jobId: string): Observable<MessageEvent> {
    return this.minerService.streamJob(jobId);
  }

  @Get('reports')
  listReports() {
    return this.minerService.listReports();
  }

  @Get('reports/:id')
  getReport(@Param('id') id: string) {
    return this.minerService.getReport(id);
  }

  @Get('reports/:id/export')
  exportReport(
    @Param('id') id: string,
    @Query('format') format: string = 'markdown',
    @Res() res: Response,
  ) {
    const report = this.minerService.getReport(id);
    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="painradar-report-${report.id}.json"`,
      );
      return res.send(JSON.stringify(report, null, 2));
    }

    const md = this.minerService.toMarkdown(report);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="painradar-report-${report.id}.md"`,
    );
    return res.send(md);
  }
}
