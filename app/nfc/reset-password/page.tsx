import AccountForm from '@/components/nfc/AccountForm'
import { nfcGate } from '@/lib/nfc/server'

export default async function NfcReset() {
  await nfcGate()
  return <AccountForm mode="reset" />
}
