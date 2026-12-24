import AccountForm from '@/components/nfc/AccountForm'
import { nfcGate } from '@/lib/nfc/server'

export default async function NfcLogin() {
  await nfcGate()
  return <AccountForm mode="login" />
}
