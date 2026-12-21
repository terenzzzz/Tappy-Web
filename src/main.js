import { createApp } from "vue";
import App from "./App.vue";
import ConnectPage from "./components/ConnectPage.vue";
import LeaderboardPage from "./components/LeaderboardPage.vue";
import LandingPage from "./components/LandingPage.vue";
import LoginPage from "./components/LoginPage.vue";
import StatusPage from "./components/StatusPage.vue";
import TutorialPage from "./components/TutorialPage.vue";
import { applyPageSeo } from "./seo.js";
import { initTheme } from "./theme.js";
import "./styles.css";

initTheme();

const path = window.location.pathname.replace(/\/+$/, "") || "/";
applyPageSeo(path);

const routes = {
  "/": LandingPage,
  "/dashboard": App,
  "/login": LoginPage,
  "/connect": ConnectPage,
  "/leaderboard": LeaderboardPage,
  "/status": StatusPage,
  "/guide": TutorialPage,
  "/product": LandingPage
};

const root = routes[path] || LandingPage;

createApp(root).mount("#app");
