const nodemailer = require("nodemailer");
const env = require("../config/env");

let transporter = null;

if (env.mailHost) {
  const options = {
    host: env.mailHost,
    port: env.mailPort,
    secure: env.mailSecure,
  };

  if (env.mailUser && env.mailPass) {
    options.auth = {
      user: env.mailUser,
      pass: env.mailPass,
    };
  }

  transporter = nodemailer.createTransport(options);
}

async function sendAuthEmail({ to, subject, text }) {
  if (!transporter) {
    if (env.nodeEnv === "development" || env.nodeEnv === "test") {
      console.info("\n[Development email preview]");
      console.info("To: " + to);
      console.info("Subject: " + subject);
      console.info(text);
      console.info("[End development email preview]\n");
      return;
    }

    throw new Error("Email transport is not configured.");
  }

  await transporter.sendMail({
    from: env.mailFrom,
    to,
    subject,
    text,
  });
}

module.exports = {
  sendAuthEmail,
};
