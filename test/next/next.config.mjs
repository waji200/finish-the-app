export default { typescript: { ignoreBuildErrors: true }, redirects: async () => [{ source: "/old/:path*", destination: "/", permanent: true }] }
