import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { redisStore } from 'cache-manager-redis-yet';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SearchModule } from './search_module/search.module';
import { CacheController } from './cache.controller';
import {HealthController} from "./health.controller";

@Module({
  imports: [
    CacheModule.registerAsync({
      isGlobal: true,
      useFactory: async () => ({
        store: await redisStore({
          socket: {
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379', 10),
          },
          ttl: parseInt(process.env.REDIS_TTL || '300', 10),
        }),
      }),
    }),
    SearchModule,
  ],
  controllers: [AppController, CacheController, HealthController],
  providers: [AppService],
})
export class AppModule {}