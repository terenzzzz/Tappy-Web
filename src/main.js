import { createApp } from "vue";
import App from "./App.vue";
import LeaderboardPage from "./components/LeaderboardPage.vue";
import LandingPage from "./components/LandingPage.vue";
import LoginPage from "./components/LoginPage.vue";
import StatusPage from "./components/StatusPage.vue";
import TutorialPage from "./components/TutorialPage.vue";
import "./styles.css";

const path = window.location.pathname.replace(/\/+$/, "") || "/";

const routes = {
  "/": LandingPage,
  "/dashboard": App,
  "/login": LoginPage,
  "/leaderboard": LeaderboardPage,
  "/status": StatusPage,
  "/guide": TutorialPage,
  "/product": LandingPage
};

const root = routes[path] || LandingPage;

createApp(root).mount("#app");
