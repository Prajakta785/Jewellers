import dayjs from 'dayjs';

export const getRangePresets = (t) => [
  { label: t('today', 'Today'), value: [dayjs().startOf('day'), dayjs().endOf('day')] },
  { label: t('last7Days', 'Last 7 Days'), value: [dayjs().subtract(7, 'd'), dayjs()] },
  { label: t('last15Days', 'Last 15 Days'), value: [dayjs().subtract(15, 'd'), dayjs()] },
  { label: t('thisMonth', 'This Month'), value: [dayjs().startOf('month'), dayjs()] },
  { label: t('lastMonth', 'Last Month'), value: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] },
  { label: t('last3Months', 'Last 3 Months'), value: [dayjs().subtract(3, 'month'), dayjs()] },
  { label: t('last6Months', 'Last 6 Months'), value: [dayjs().subtract(6, 'month'), dayjs()] },
  { label: t('thisYear', 'This Year'), value: [dayjs().startOf('year'), dayjs()] },
  { label: t('lastYear', 'Last Year'), value: [dayjs().subtract(1, 'year').startOf('year'), dayjs().subtract(1, 'year').endOf('year')] },
];
