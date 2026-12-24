'use client'
import NfcNav from './NfcNav'
import { NFC_PUBLIC } from '@/lib/nfc/config'
import { createClient } from '@/lib/supabase/client'

/* The NFC is its own league, so its header carries nothing from the NFSPL. */
export default function NfcHeader({ loggedIn, admin }: { loggedIn: boolean; admin: boolean }) {
  async function logout() {
    await createClient().auth.signOut()
    window.location.href = NFC_PUBLIC ? '/nfc' : '/'
  }
  return (
    <>
      <header className="nfc-head">
        <a href="/nfc" className="nfc-brand" aria-label="Grassroots Fantasy SNZ NFC, home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/gf-mark.png" alt="" />
          <span><small>Grassroots Fantasy</small><b className="nfc-wide">SNZ NFC</b></span>
        </a>
        <div className="nfc-head-nav"><NfcNav admin={admin} /></div>
        <div className="nfc-head-acct">
          {loggedIn
            ? <button type="button" onClick={logout}>Log out</button>
            : <><a href="/nfc/login">Log in</a><a href="/nfc/join" className="gold">Join</a></>}
        </div>
      </header>
      <div className="nfc-under-nav nfc-wrap"><NfcNav admin={admin} /></div>
    </>
  )
}
