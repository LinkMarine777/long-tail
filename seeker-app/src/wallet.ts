// Sign in with the phone's wallet through Mobile Wallet Adapter (Seeker / Saga / any Android wallet, or Solana Mobile's Fake Wallet
// on an emulator): one approval connects and signs the bot's sign-in message. Nothing is ever sent on chain from this app.
import { transact } from "@solana-mobile/mobile-wallet-adapter-protocol-web3js";
import { PublicKey } from "@solana/web3.js";
import { toUint8Array } from "js-base64";
import { finishSignIn, saveSession, signInFields, Session } from "./api";

export const APP_IDENTITY = { name: "Terminal 7", uri: "https://terminal7.xyz", icon: "favicon.ico" };

export async function signIn(): Promise<Session> {
  const { nonce, siws } = await signInFields();
  const res = await transact(async (wallet) =>
    wallet.authorize({ identity: APP_IDENTITY, chain: "solana:mainnet", sign_in_payload: siws })
  );
  const r = res.sign_in_result;
  if (!r) throw new Error("This wallet didn't sign in: try another wallet");
  const w = new PublicKey(toUint8Array(r.address)).toBase58();
  const msg = Buffer.from(toUint8Array(r.signed_message)).toString("utf8");
  return finishSignIn(w, nonce, msg, r.signature);
}

export const signOut = () => saveSession(null);
