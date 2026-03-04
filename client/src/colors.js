export const HOLI_COLORS = ["#ff3d9a", "#ffd940", "#20d9ff", "#9c4dff", "#52ff66"];
export const GREETINGS = ["Happy Holi!", "Let the Colors Fly!", "Festival of Joy!"];

export const randomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const randomColor = () => randomItem(HOLI_COLORS);