import { utilities as nestWinstonModuleUtilities } from 'nest-winston';
import { NAME_JOB } from 'src/main';
import * as winston from 'winston';

export const getNameService = () => NAME_JOB.toLocaleLowerCase().replace(/ /g, '-');

export function createLoggerOption(appName: string) {
  return {
    transports: [
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.ms(),
          nestWinstonModuleUtilities.format.nestLike(appName, {
            colors: true,
            prettyPrint: true,
          }),
        ),
      }),
    ],
  };
}

export async function batchingPromise<T>(
  callback: (page: number, batchSize: number, i: number) => Promise<T[]>,
  count: number | (() => Promise<number>),
): Promise<T[]> {
  const totalElements = typeof count === 'number' ? count : await count();
  const batchSize = 500;
  const totalPages = Math.ceil(totalElements / batchSize);
  const allAssessment: T[] = [];

  for (let page = 0; page < totalPages / 5; page += 1) {
    const promises: Promise<T[]>[] = [];
    for (let i = 0; i < 5 && page * 5 + i < totalPages; i += 1) {
      promises.push(callback(page, batchSize, i));
    }

    // eslint-disable-next-line no-await-in-loop
    const results = await Promise.all(promises);
    allAssessment.push(...results.flat());
  }
  return allAssessment;
}
