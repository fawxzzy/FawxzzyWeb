import { AccountPageShell } from "@/components/account/account-page-shell";
import { MazerOAuthAuthorization } from "@/components/account/mazer-oauth-authorization";
import { accountPageMetadata } from "@/lib/account-metadata";

export const metadata = accountPageMetadata(
  "App sign-in",
  "Sign in to Mazer or Fawxzzy Finance with your Fawxzzy account.",
  "/oauth/authorize",
);

export default function OAuthAuthorizePage() {
  return (
    <AccountPageShell
      eyebrow="Fawxzzy account"
      intro="One secure account for every Fawxzzy app."
      title="App sign-in."
      variant="utility"
    >
      <MazerOAuthAuthorization />
    </AccountPageShell>
  );
}
