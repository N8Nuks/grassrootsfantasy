import { redirect } from 'next/navigation'
import { NFC_PUBLIC } from '@/lib/nfc/config'
import { nfcGate, nfcMarketOpen } from '@/lib/nfc/server'
import EnterForm from '../team/EnterForm'

export default async function NfcJoin() {
  const { user } = await nfcGate()
  if (user && NFC_PUBLIC) redirect('/nfc/team')
  if (NFC_PUBLIC && !(await nfcMarketOpen())) return (
    <section style={{ padding: '40px 0' }}>
      <h1>Not open yet</h1>
      <p style={{ fontSize: '17px', lineHeight: 1.6, margin: '18px 0 22px' }}>Entries open once the teams are named.</p>
      <a className="nfc-btn" href="/nfc/players">See the players</a>
    </section>
  )
  return <EnterForm account preview={!NFC_PUBLIC} />
}
