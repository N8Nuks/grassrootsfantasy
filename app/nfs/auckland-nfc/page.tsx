import { redirect } from 'next/navigation'

// Old address from the first NFC announcement — the teams now live at /nfs/nfc-teams
export default function AucklandNfc() {
  redirect('/nfs/nfc-teams')
}
