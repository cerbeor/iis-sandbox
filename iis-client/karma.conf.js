// Karma configuration, same settings as EHR-Sandbox/ui. `npm test` runs headed
// and watches; `npm run test:ci` runs once in ChromeHeadless with coverage.
// No coverage gate yet: specs start in 2026-12 with the shared library; add
// thresholds once the suite covers the core flows, then only raise them.
module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine', '@angular-devkit/build-angular'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
      require('karma-coverage'),
      require('karma-junit-reporter'),
      require('@angular-devkit/build-angular/plugins/karma'),
    ],
    client: {
      jasmine: {
        // Surface order-dependent tests early rather than in CI.
        random: true,
        failSpecWithNoExpectations: true,
      },
      clearContext: false,
    },
    jasmineHtmlReporter: {suppressAll: true},
    coverageReporter: {
      dir: require('path').join(__dirname, './coverage/iis-client'),
      subdir: '.',
      reporters: [{type: 'html'}, {type: 'text-summary'}, {type: 'lcovonly'}],
    },
    junitReporter: {
      outputDir: require('path').join(__dirname, './coverage/iis-client'),
      outputFile: 'junit.xml',
      useBrowserName: false,
    },
    reporters: ['progress', 'kjhtml'],
    browsers: ['Chrome'],
    customLaunchers: {
      ChromeHeadlessCI: {
        base: 'ChromeHeadless',
        flags: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
      },
    },
    restartOnFileChange: true,
  });
};
