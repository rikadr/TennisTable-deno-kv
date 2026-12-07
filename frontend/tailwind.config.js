/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    fontFamily: {
      display: ["Oooh Baby", "cursive"],
    },
    extend: {
      screens: {
        xs: "470px",
        // Viewport-height breakpoint: phones with room to spare (a Pixel, a
        // Plus/Max iPhone) get roomier vertical spacing than an iPhone SE.
        tall: { raw: "(min-height: 740px)" },
      },
      colors: {
        primary: {
          text: withOpacityValue("--color-primary-text"),
          background: withOpacityValue("--color-primary-background"),
        },
        secondary: {
          text: withOpacityValue("--color-secondary-text"),
          background: withOpacityValue("--color-secondary-background"),
        },
        tertiary: {
          text: withOpacityValue("--color-tertiary-text"),
          background: withOpacityValue("--color-tertiary-background"),
        },
      },
      backgroundImage: {
        "theme-image": "var(--background-image-url)",
      },
      animation: {
        "ping-once": "ping-once 1000ms ease-in-out 1000ms forwards",
        wiggle: "wiggle 1s ease-in-out 500ms forwards",
        shimmer: "shimmer 2s ease-in-out infinite",
        "draw-reveal": "draw-reveal 400ms ease-out",
        "wrapped-rise": "wrapped-rise 700ms cubic-bezier(0.2, 0.8, 0.2, 1) both",
        "wrapped-pop": "wrapped-pop 800ms cubic-bezier(0.2, 0.8, 0.2, 1.2) both",
        "wrapped-grow-x": "wrapped-grow-x 900ms cubic-bezier(0.2, 0.8, 0.2, 1) both",
        "wrapped-grow-y": "wrapped-grow-y 900ms cubic-bezier(0.2, 0.8, 0.2, 1) both",
        "wrapped-float": "wrapped-float 6s ease-in-out infinite",
      },
      keyframes: {
        "wrapped-rise": {
          "0%": { transform: "translateY(32px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "wrapped-pop": {
          "0%": { transform: "scale(0.3) rotate(-8deg)", opacity: "0" },
          "100%": { transform: "scale(1) rotate(0deg)", opacity: "1" },
        },
        "wrapped-grow-x": {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
        "wrapped-grow-y": {
          "0%": { transform: "scaleY(0)" },
          "100%": { transform: "scaleY(1)" },
        },
        "wrapped-float": {
          "0%, 100%": { transform: "translate(0, 0) scale(1)" },
          "50%": { transform: "translate(6%, -4%) scale(1.08)" },
        },
        "draw-reveal": {
          "0%": { transform: "scale(0.7)", opacity: "0" },
          "60%": { transform: "scale(1.05)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "ping-once": {
          "0%": { transform: "scale(1)", opacity: "1" },
          "15%": { transform: "scale(0.7)", opacity: "1" },
          "100%": { transform: "scale(3)", opacity: "0" },
        },
        wiggle: {
          "0%": { transform: "rotate(0deg)" },
          "10%": { transform: "rotate(-3deg)" },
          "20%": { transform: "rotate(6deg)" },
          "30%": { transform: "rotate(-8deg)" },
          "40%": { transform: "rotate(8deg)" },
          "50%": { transform: "rotate(-8deg)" },
          "60%": { transform: "rotate(6deg)" },
          "70%": { transform: "rotate(-4deg)" },
          "80%": { transform: "rotate(2deg)" },
          "90%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(0deg)" },
        },
        shimmer: {
          "0%": {
            transform: "translateX(-100%)",
          },
          "100%": {
            transform: "translateX(100%)",
          },
        },
      },
    },
  },
  plugins: [],
};

function withOpacityValue(variable) {
  return ({ opacityValue }) => {
    if (opacityValue === undefined) {
      return `rgb(var(${variable}))`;
    }
    return `rgba(var(${variable}),${opacityValue})`;
  };
}
