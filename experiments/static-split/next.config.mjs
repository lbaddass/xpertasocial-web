/** Static-only build for the spike; never loaded by the main Next app. */
const nextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: false,
};
export default nextConfig;
