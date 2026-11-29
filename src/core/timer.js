class ExamTimer {
  #handle = null;

  start(tick) {
    this.stop();
    tick();
    this.#handle = setInterval(tick, 1000);
  }

  stop() {
    if (this.#handle !== null) {
      clearInterval(this.#handle);
      this.#handle = null;
    }
  }
}

const timer = new ExamTimer();
const startTimer = tick => timer.start(tick);
const stopTimer = () => timer.stop();

export { ExamTimer, startTimer, stopTimer };
