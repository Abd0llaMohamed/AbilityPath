import nodemailer from 'nodemailer';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

export const sendEmail = async (options: EmailOptions) => {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS || !process.env.EMAIL_FROM) {
    console.error('SMTP credentials are not fully configured in environment variables.');
    throw new Error('Email service is not configured');
  }

  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  // Create transporter
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST.trim(),
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: {
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS,
    },
  });

  const htmlTemplate = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${options.subject}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #0f172a; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05); overflow: hidden; }
        .header { background-color: #4f46e5; color: #ffffff; padding: 30px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; letter-spacing: -0.5px; }
        .content { padding: 40px 30px; }
        .content h2 { margin-top: 0; font-size: 20px; color: #1e293b; }
        .content-body { color: #475569; line-height: 1.6; font-size: 16px; }
        .btn { display: inline-block; padding: 12px 24px; background-color: #4f46e5; color: #ffffff !important; text-decoration: none; border-radius: 6px; font-weight: 500; margin: 20px 0; }
        .btn-fallback { margin-top: 10px; font-size: 13px; color: #64748b; word-break: break-all; }
        .footer { background-color: #f1f5f9; padding: 20px; text-align: center; color: #64748b; font-size: 14px; border-top: 1px solid #e2e8f0; }
        @media (prefers-color-scheme: dark) {
          body { background-color: #0f172a; color: #f8fafc; }
          .container { background-color: #1e293b; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2); }
          .content h2 { color: #f1f5f9; }
          .content-body { color: #cbd5e1; }
          .footer { background-color: #0f172a; color: #94a3b8; border-top-color: #334155; }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>AbilityPath</h1>
        </div>
        <div class="content">
          <h2>${options.subject}</h2>
          <div class="content-body">
            ${options.html}
          </div>
        </div>
        <div class="footer">
          <p style="margin: 0;">&copy; ${new Date().getFullYear()} AbilityPath. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"AbilityPath" <${process.env.EMAIL_FROM}>`,
      to: options.to,
      subject: options.subject,
      html: htmlTemplate,
    });

    console.log('Email sent successfully: %s', info.messageId);
    
    // Log preview URL if using Ethereal email for testing
    if (process.env.SMTP_HOST === 'smtp.ethereal.email') {
      console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
    }
    
    return info;
  } catch (error: any) {
    console.error('Error sending email:', error);
    throw error;
  }
};
