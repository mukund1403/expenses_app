'use client';

import { useEffect, useState } from 'react';
import { Box, Tab, Tabs } from '@mui/material';
import { Transaction } from '@/components/transactions/consts';
import AnalyticsDashboard from '@/components/analytics/AnalyticsDashboard';
import AnalyticsOverview from '@/components/analytics/AnalyticsOverview';

export type AnalyticsTab = 'monthly' | 'overview';

export default function AnalyticsTabs({
  transactionList,
  initialTab = 'overview',
}: {
  transactionList: Transaction[];
  initialTab?: AnalyticsTab;
}) {
  const [tab, setTab] = useState<AnalyticsTab>(initialTab);

  // Remember the tab in the URL (/analytics?tab=monthly) so a refresh keeps it.
  // Overview is the default, so it gets the plain /analytics URL.
  useEffect(() => {
    const url = tab === 'monthly' ? '/analytics?tab=monthly' : '/analytics';
    if (`${window.location.pathname}${window.location.search}` !== url) {
      window.history.replaceState(null, '', url);
    }
  }, [tab]);

  return (
    <Box>
      <Box
        sx={{
          margin: '0.5rem',
          marginBottom: 0,
          borderRadius: '0.5rem',
          backgroundColor: 'background.paper',
          boxShadow: 3,
          overflow: 'hidden',
        }}
      >
        <Tabs
          value={tab}
          onChange={(_, value: AnalyticsTab) => setTab(value)}
          variant='fullWidth'
        >
          <Tab value='overview' label='Overview' />
          <Tab value='monthly' label='Monthly' />
        </Tabs>
      </Box>

      {tab === 'overview' ? (
        <AnalyticsOverview transactionList={transactionList} />
      ) : (
        <AnalyticsDashboard transactionList={transactionList} />
      )}
    </Box>
  );
}
