import type { NextConfig } from 'next';

export const securityHeaders: Array<{ key: string; value: string }>;
export const cspEnforced: string;
export const cspReportOnly: string;
declare const nextConfig: NextConfig;
export default nextConfig;
