/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Fully client-side app: export static files for Firebase Hosting (firebase.json serves ./out).
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
