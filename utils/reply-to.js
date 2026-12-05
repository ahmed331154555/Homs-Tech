"use strict";

/*
 * Reply-To for e-mails to customers. Replies to this address arrive through
 * the Resend inbound webhook in Admin › E-mail. Override with RESEND_REPLY_TO.
 */
const DEFAULT_REPLY_TO = "mail@inbound.homs-tech.nl";

function customerReplyTo(env = process.env) {
  const value = String((env && env.RESEND_REPLY_TO) || "").trim();
  return value || DEFAULT_REPLY_TO;
}

module.exports = { DEFAULT_REPLY_TO, customerReplyTo };
