'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  Transaction,
  transactionCategoryExpenseMap,
  transactionCategoryIncomeMap,
} from '@/components/transactions/consts';
import { getExchangeRates } from '@/components/analytics/utils';
import {
  computeOverview,
  Granularity,
} from '@/components/analytics/overviewUtils';

// Same category list as the transactions filter
const CATEGORY_KEYS = Object.keys({
  ...transactionCategoryExpenseMap,
  ...transactionCategoryIncomeMap,
}).sort();

const SPENT_COLOR = '#f43f5e';
const INCOME_COLOR = '#10b981';
const TABLE_PAGE = 12;

const cardSx = {
  borderRadius: '0.5rem',
  backgroundColor: 'background.paper',
  padding: '1rem',
  boxShadow: 3,
};

function formatCategory(c: string) {
  return c.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatMoney(value: number, currency: string) {
  return `${currency} ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCompact(value: number) {
  return value.toLocaleString(undefined, {
    notation: 'compact',
    maximumFractionDigits: 1,
  });
}

function getMostUsedCurrency(transactions: Transaction[]): string {
  const counts: Record<string, number> = {};
  transactions.forEach(({ currency }) => {
    counts[currency] = (counts[currency] ?? 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'USD';
}

function StatTile({
  label,
  value,
  caption,
  color,
}: {
  label: string;
  value: string;
  caption?: string;
  color?: string;
}) {
  return (
    <Box sx={{ ...cardSx, minWidth: 0 }}>
      <Typography variant='overline' color='text.secondary' noWrap>
        {label}
      </Typography>
      <Typography
        variant='h6'
        fontWeight={700}
        sx={{ color, fontSize: { xs: '1rem', sm: '1.25rem' } }}
        noWrap
      >
        {value}
      </Typography>
      {caption && (
        <Typography variant='caption' color='text.secondary' noWrap>
          {caption}
        </Typography>
      )}
    </Box>
  );
}

export default function AnalyticsOverview({
  transactionList,
}: {
  transactionList: Transaction[];
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [granularity, setGranularity] = useState<Granularity>('month');
  const [category, setCategory] = useState<string>('all');
  const [showAllRows, setShowAllRows] = useState(false);

  /* Currency: everything is shown in the most-used currency, like the
     transactions page, converted at today's rates. */
  const baseCurrency = useMemo(
    () => getMostUsedCurrency(transactionList),
    [transactionList],
  );
  const needsConversion = useMemo(
    () => transactionList.some((t) => t.currency !== baseCurrency),
    [transactionList, baseCurrency],
  );

  const [ratesResult, setRatesResult] = useState<{
    base: string;
    rates: Record<string, number> | null;
  } | null>(null);

  useEffect(() => {
    if (!needsConversion) return;
    let cancelled = false;
    getExchangeRates(baseCurrency)
      .then(({ rates }) => {
        if (!cancelled) setRatesResult({ base: baseCurrency, rates });
      })
      .catch(() => {
        if (!cancelled) setRatesResult({ base: baseCurrency, rates: null });
      });
    return () => {
      cancelled = true;
    };
  }, [baseCurrency, needsConversion]);

  const ratesReady = !needsConversion || ratesResult?.base === baseCurrency;
  const rates = ratesResult?.base === baseCurrency ? ratesResult.rates : null;

  // Currencies we couldn't convert (rates missing or the fetch failed)
  const unconverted = useMemo(() => {
    if (!needsConversion || !ratesReady) return [];
    const set = new Set<string>();
    transactionList.forEach(({ currency }) => {
      if (currency !== baseCurrency && !rates?.[currency]) set.add(currency);
    });
    return Array.from(set).sort();
  }, [transactionList, baseCurrency, needsConversion, ratesReady, rates]);

  const stats = useMemo(
    () =>
      computeOverview(transactionList, granularity, category, (amount, cur) => {
        if (cur === baseCurrency) return amount;
        const rate = rates?.[cur];
        return rate ? amount / rate : amount;
      }),
    [transactionList, granularity, category, baseCurrency, rates],
  );

  const unit = granularity === 'month' ? 'month' : 'week';
  const hasSpent = stats.totalSpent > 0;
  const hasIncome = stats.totalIncome > 0;

  // Scroll the chart to the most recent periods when it changes
  const chartScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = chartScrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [stats.periods.length, granularity]);

  const tableRows = useMemo(() => {
    const newestFirst = [...stats.periods].reverse();
    return showAllRows ? newestFirst : newestFirst.slice(0, TABLE_PAGE);
  }, [stats.periods, showAllRows]);

  return (
    <Stack spacing={1} sx={{ margin: '0.5rem' }}>
      {/* Intro + controls */}
      <Box sx={cardSx}>
        <Typography variant='body1' sx={{ mb: 2 }}>
          All the summary statistics you need, with the granularity you want.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <FormControl size='small' sx={{ minWidth: 180 }}>
            <InputLabel id='overview-granularity'>Date granularity</InputLabel>
            <Select
              labelId='overview-granularity'
              label='Date granularity'
              value={granularity}
              onChange={(e) => {
                setGranularity(e.target.value as Granularity);
                setShowAllRows(false);
              }}
            >
              <MenuItem value='month'>By month</MenuItem>
              <MenuItem value='week'>By week</MenuItem>
            </Select>
          </FormControl>
          <FormControl size='small' sx={{ minWidth: 180 }}>
            <InputLabel id='overview-filter'>Filter</InputLabel>
            <Select
              labelId='overview-filter'
              label='Filter'
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setShowAllRows(false);
              }}
            >
              <MenuItem value='all'>All</MenuItem>
              {CATEGORY_KEYS.map((c) => (
                <MenuItem key={c} value={c}>
                  {formatCategory(c)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5 }}>
          <Typography variant='caption' color='text.secondary'>
            Amounts in {baseCurrency}
            {needsConversion
              ? ", other currencies converted at today's rates"
              : ''}
            .
          </Typography>
          {!ratesReady && <CircularProgress size={12} />}
        </Box>
        {unconverted.length > 0 && (
          <Alert severity='warning' sx={{ mt: 1, py: 0, fontSize: '0.8rem' }}>
            Couldn&apos;t get exchange rates for {unconverted.join(', ')}, so
            those amounts are counted unconverted.
          </Alert>
        )}
      </Box>

      {stats.transactionCount === 0 ? (
        <Box sx={cardSx}>
          <Typography
            variant='body2'
            color='text.secondary'
            textAlign='center'
            py={4}
          >
            No transactions
            {category === 'all' ? '' : ` in ${formatCategory(category)}`} yet.
          </Typography>
        </Box>
      ) : (
        <>
          {/* Summary tiles */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
              gap: 1,
            }}
          >
            <StatTile
              label='Total spent'
              value={formatMoney(stats.totalSpent, baseCurrency)}
              caption={`${stats.transactionCount} transactions`}
              color={SPENT_COLOR}
            />
            <StatTile
              label='Total income'
              value={formatMoney(stats.totalIncome, baseCurrency)}
              caption={`Net ${formatMoney(
                stats.totalIncome - stats.totalSpent,
                baseCurrency,
              )}`}
              color={INCOME_COLOR}
            />
            <StatTile
              label={`Avg spent / ${unit}`}
              value={formatMoney(stats.avgSpent, baseCurrency)}
              caption={`Over ${stats.periods.length} ${unit}${
                stats.periods.length === 1 ? '' : 's'
              }`}
            />
            <StatTile
              label={`Highest ${unit}`}
              value={
                stats.highestSpend
                  ? formatMoney(stats.highestSpend.spent, baseCurrency)
                  : '—'
              }
              caption={stats.highestSpend?.longLabel ?? 'No spending yet'}
            />
          </Box>

          {/* Chart: scrolls sideways when there are many periods */}
          <Box sx={cardSx}>
            <Typography variant='subtitle2' fontWeight={700} sx={{ mb: 1 }}>
              {hasSpent && hasIncome
                ? 'Spending and income'
                : hasIncome
                  ? 'Income'
                  : 'Spending'}{' '}
              by {unit}
            </Typography>
            <Box ref={chartScrollRef} sx={{ overflowX: 'auto' }}>
              <Box
                sx={{
                  minWidth:
                    stats.periods.length * (hasSpent && hasIncome ? 48 : 36),
                }}
              >
                <ResponsiveContainer width='100%' height={280}>
                  <BarChart
                    data={stats.periods}
                    margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
                  >
                    <XAxis
                      dataKey='label'
                      tick={{
                        fontSize: 11,
                        fill: theme.palette.text.secondary,
                      }}
                      interval='preserveStartEnd'
                    />
                    <YAxis
                      tick={{
                        fontSize: 11,
                        fill: theme.palette.text.secondary,
                      }}
                      tickFormatter={formatCompact}
                      width={45}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                      contentStyle={{
                        backgroundColor: theme.palette.background.paper,
                        border: `1px solid ${theme.palette.divider}`,
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      labelFormatter={(_, payload) =>
                        payload?.[0]?.payload?.longLabel ?? ''
                      }
                      formatter={(value) =>
                        formatMoney(Number(value), baseCurrency)
                      }
                    />
                    {hasSpent && hasIncome && (
                      <Legend
                        wrapperStyle={{ fontSize: 12 }}
                        verticalAlign='top'
                      />
                    )}
                    {hasSpent && (
                      <Bar
                        dataKey='spent'
                        name='Spent'
                        fill={SPENT_COLOR}
                        radius={[4, 4, 0, 0]}
                      />
                    )}
                    {hasIncome && (
                      <Bar
                        dataKey='income'
                        name='Income'
                        fill={INCOME_COLOR}
                        radius={[4, 4, 0, 0]}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Box>
          </Box>

          {/* Per-period table, newest first */}
          <Box sx={{ ...cardSx, px: { xs: 0.5, sm: 1 } }}>
            <Table size='small'>
              <TableHead>
                <TableRow>
                  {[
                    granularity === 'month' ? 'Month' : 'Week',
                    'Spent',
                    'Income',
                    'Net',
                    ...(isMobile ? [] : ['Transactions']),
                  ].map((col, i) => (
                    <TableCell
                      key={col}
                      align={i === 0 ? 'left' : 'right'}
                      sx={{
                        color: 'text.secondary',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                      }}
                    >
                      {col}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {tableRows.map((p) => (
                  <TableRow
                    key={p.key}
                    sx={{ '&:last-child td': { border: 0 } }}
                  >
                    <TableCell sx={{ fontSize: '0.8rem' }}>
                      {isMobile ? p.label : p.longLabel}
                    </TableCell>
                    <TableCell align='right' sx={{ fontSize: '0.8rem' }}>
                      {p.spent ? formatMoney(p.spent, baseCurrency) : '—'}
                    </TableCell>
                    <TableCell align='right' sx={{ fontSize: '0.8rem' }}>
                      {p.income ? formatMoney(p.income, baseCurrency) : '—'}
                    </TableCell>
                    <TableCell
                      align='right'
                      sx={{
                        fontSize: '0.8rem',
                        color:
                          p.net > 0
                            ? INCOME_COLOR
                            : p.net < 0
                              ? SPENT_COLOR
                              : 'text.secondary',
                      }}
                    >
                      {p.count ? formatMoney(p.net, baseCurrency) : '—'}
                    </TableCell>
                    {!isMobile && (
                      <TableCell align='right' sx={{ fontSize: '0.8rem' }}>
                        {p.count || '—'}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {stats.periods.length > TABLE_PAGE && (
              <Box sx={{ textAlign: 'center', mt: 1 }}>
                <Button size='small' onClick={() => setShowAllRows((v) => !v)}>
                  {showAllRows
                    ? 'Show less'
                    : `Show all ${stats.periods.length} ${unit}s`}
                </Button>
              </Box>
            )}
          </Box>
        </>
      )}
    </Stack>
  );
}
