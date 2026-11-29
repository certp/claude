import { LS } from './storage.js';

class AppState {
  route = {cert:null, mode:null};
  learn = null;
  exam = null;
  reviewFilter = null;
  reviewId = null;
  reveal = false;
  peekId = null;
  language = LS.get('ccprac.v1.lang') || 'en';
  settingsOpen = false;

  setLanguage(language) {
    this.language = language;
    LS.set('ccprac.v1.lang', language);
  }

  beginRoute(route) {
    this.route = route;
    this.reveal = false;
    this.settingsOpen = false;
    if (!route.cert) this.learn = this.exam = null;
  }

  clearReview() {
    this.reviewFilter = this.reviewId = null;
  }
}

const appState = new AppState();
const setLang = language => appState.setLanguage(language);

export { AppState, appState, setLang };
