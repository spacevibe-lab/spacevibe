// Client entry. The page markup is prerendered (src/entry-server.tsx), so this
// file only loads the fonts and CSS and adds behaviour to what is already there.

import "@fontsource/cal-sans/400.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./styles.css";
import { startHero } from "./heroLoop";
import { initMobileMenu } from "./mobileMenu";
import { applyPlatformLabels } from "./platform";

applyPlatformLabels();
startHero();
initMobileMenu();
