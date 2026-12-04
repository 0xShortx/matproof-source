#!/bin/sh
# Generate one Ed25519 signing key for Sealed Evidence Bundles and store it in
# 1Password. Run once for prod, once for staging, with different KEY_ID values.
#
#   sh scripts/gen-evidence-key.sh prod
#   sh scripts/gen-evidence-key.sh staging
#
# Needs `op signin` first. After it prints the gh commands, add the three
# names to the .kamal/secrets heredoc in the matching workflow AND to the
# `secret:` list in the matching config/deploy*.api.yml — Kamal refuses to
# boot if a name is listed there but CI never wrote it.
set -e
ENVNAME="${1:?usage: gen-evidence-key.sh <prod|staging>}"
KEY_ID="mp-$(date +%Y-%m)${2:+-$2}"
[ "$ENVNAME" = "staging" ] && KEY_ID="mp-staging-$(date +%Y-%m)"

OUT=$(node -e "
const {generateKeyPairSync}=require('crypto');
const k=generateKeyPairSync('ed25519');
console.log(k.privateKey.export({format:'der',type:'pkcs8'}).toString('base64'));
console.log(k.publicKey.export({format:'der',type:'spki'}).toString('base64'));
")
PRIV=$(echo "$OUT" | sed -n 1p)
PUB=$(echo "$OUT"  | sed -n 2p)
KEYS_JSON=$(printf '[{"keyId":"%s","alg":"ed25519","publicKey":"%s","validFrom":"%s","validUntil":null,"revokedAt":null}]' \
  "$KEY_ID" "$PUB" "$(date -u +%Y-%m-%dT00:00:00.000Z)")

op item create --category "Secure Note" --vault Matproof \
  --title "matproof-evidence-signing-key-$ENVNAME" \
  "private_key_b64[password]=$PRIV" \
  "public_key_b64[text]=$PUB" \
  "key_id[text]=$KEY_ID" \
  "keys_json[text]=$KEYS_JSON" >/dev/null

echo "Stored in 1Password: matproof-evidence-signing-key-$ENVNAME"
echo "key_id: $KEY_ID"
echo ""
echo "Now set the GitHub secrets:"
if [ "$ENVNAME" = "staging" ]; then P="STAGING_"; else P=""; fi
echo "  gh secret set ${P}EVIDENCE_SIGNING_KEY_ED25519_B64 -R 0xShortx/matproof -b '$PRIV'"
echo "  gh secret set ${P}EVIDENCE_SIGNING_KEY_ID -R 0xShortx/matproof -b '$KEY_ID'"
echo "  gh secret set ${P}EVIDENCE_SIGNING_KEYS_JSON -R 0xShortx/matproof -b '$KEYS_JSON'"
