// api: the single server-side entry point for the web app (the Appwrite free
// plan allows two functions; the other is the scheduled `cleanup`).
//
// Requests carry { scope, action, ... }:
//   scope "customer"  customer actions (anonymous session required)   ./customer.js
//   scope "printer"   printer actions (printer account required)      ./printer.js
//   scope "admin"     admin portal (login, then admin session)        ./admin.js
//
// Each scope does its own session and permission checks; this file only routes.

import { body, fail } from './lib/server.js';
import customer from './customer.js';
import printer from './printer.js';
import admin from './admin.js';

const SCOPES = { customer, printer, admin };

export default async (ctx) => {
  const scope = body(ctx.req).scope;
  const handler = Object.prototype.hasOwnProperty.call(SCOPES, scope) ? SCOPES[scope] : null;
  if (!handler) return fail(ctx.res, 400, 'Unknown request.');
  return handler(ctx);
};
