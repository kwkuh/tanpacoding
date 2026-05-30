module.exports = {
  output: 'standalone',
  distDir: '.next',
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
  },
  images: {
    unoptimized: true
  }
}
