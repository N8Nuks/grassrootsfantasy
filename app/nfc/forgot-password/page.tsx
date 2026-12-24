import AccountForm from '@/components/nfc/AccountForm'
import { nfcGate } from '@/lib/nfc/server'

export default async function NfcForgot() {
  await nfcGate()
  return <AccountForm mode="forgot" />
}
