'use strict';

// INTENTIONAL DEMO ISSUE #6: a hardcoded fake secret committed to source.
// ForgeSec should flag this (SECRETS).
const FAKE_DEMO_SECRET_DO_NOT_USE = 'FAKE_DEMO_SECRET_DO_NOT_USE';

// INTENTIONAL DEMO ISSUE #7: a weak JWT secret fallback string. If JWT_SECRET
// is unset, a hardcoded secret is used so anyone reading the source can forge
// tokens. ForgeSec should flag this (AUTHENTICATION / weak JWT fallback).
const JWT_SECRET = process.env.JWT_SECRET || 'FAKE_DEMO_SECRET_DO_NOT_USE';
const JWT_EXPIRES_IN = '7d';

module.exports = { JWT_SECRET, JWT_EXPIRES_IN, FAKE_DEMO_SECRET_DO_NOT_USE };
