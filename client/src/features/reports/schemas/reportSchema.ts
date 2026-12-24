import type {Reading} from '../../readings/schemas/readingSchema';
export type Stats={highest:number|null;lowest:number|null;average:number|null;count:number};
export type Reports={daily:Stats&{readings:Reading[]};monthToDate:Stats;monthly:Stats};
export type ReportTab='daily'|'monthToDate'|'monthly';
