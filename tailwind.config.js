module.exports = {
  content: ['./public/**/*.html', './public/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        inter: ['Inter', 'sans-serif']
      },
      colors: {
        cyan: {
          '400': '#34d399',
          '500': '#10b981'
        }
      },
      boxShadow: {
        'cyan-glow': '0 4px 30px rgba(16, 185, 129, 0.4)',
        'cyan-glow-lg': '0 10px 40px rgba(16, 185, 129, 0.5)',
        'purple-glow': '0 0 50px rgba(139, 92, 246, 0.6), 0 0 80px rgba(124, 58, 237, 0.4)'
      }
    }
  },
  plugins: []
};
