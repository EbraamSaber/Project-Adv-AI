/** Fully static export: deployable to Vercel (or any static host) with no server code. */
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
};
export default nextConfig;
