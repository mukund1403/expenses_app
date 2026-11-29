import Alert from '@mui/material/Alert';
import { cookies } from 'next/headers';
import { Transaction } from '@/components/transactions/consts';
import { redirect } from 'next/navigation';
import TransactionForm from '@/components/transactions/TransactionForm';
import { sanitizeReturnTo } from '@/components/transactions/listFilters';

export default async function TransactionsEditPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const transaction_id = params.transaction_id;
  // The filtered list the user came from, e.g. /transactions?month=2026-10&category=others
  const returnTo = sanitizeReturnTo(params.returnTo);
  if (!transaction_id || Array.isArray(transaction_id)) {
    return <Alert severity='error'>Transaction not found.</Alert>;
  }

  const cookie = await cookies();
  const jwt = cookie.get('token')?.value;

  if (!jwt) {
    redirect('/login');
  }

  const res = await fetch(
    `${process.env.NEXT_PUBLIC_GOLANG_URL}/transactions/`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${jwt}`,
      },
      cache: 'no-store',
    },
  );

  if (res.status === 401) {
    redirect('/login');
  }

  if (!res.ok) {
    return <Alert severity='error'>Failed to fetch transaction data.</Alert>;
  }

  let transaction: Transaction;
  try {
    const data = await res.json();
    transaction = data['transaction_list'].find(
      (t: Transaction) => t.transaction_id === transaction_id,
    );
  } catch (e) {
    return <Alert severity='error'>Failed to fetch transaction data.</Alert>;
  }

  if (!transaction!) {
    return <Alert severity='error'>Transaction not found.</Alert>;
  }

  return (
    <TransactionForm
      type='edit'
      initialTransaction={transaction}
      returnTo={returnTo}
    />
  );
}
