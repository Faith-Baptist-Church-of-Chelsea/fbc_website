// Public page. Carriers check it when the church registers for texting.
// DRAFT wording: the Pastor needs to approve it before it goes live.
export const metadata = { title: 'Get church updates by text and phone', robots: { index: true, follow: true } };

const KEYWORD = process.env.SIGNUP_KEYWORD || 'JOIN';

export default function Join() {
  return (
    <main>
      <h1>Church updates by <span>text and phone</span></h1>
      <div className="card">
        <p>Text <strong>{KEYWORD}</strong> followed by your name to <a href="sms:+17344331356">(734) 433-1356</a>.</p>
        <p>By texting {KEYWORD}, you agree to receive recurring automated texts and prerecorded phone calls from
          Faith Baptist Church of Chelsea about services, events, cancellations and other church news, at the number
          you text from. Agreeing is not required to attend or to buy anything. Message frequency varies, usually a
          few a month. Message and data rates may apply. Reply STOP to stop texts and calls, or HELP for help.</p>
      </div>
      <div className="card">
        <h2>Your privacy</h2>
        <p>We keep your name, phone number, whether you have opted out, and the messages you send us, only to run
          church updates. We do not sell or share your mobile number or your consent to receive messages with third
          parties or affiliates for marketing. Our phone service provider handles your number only to deliver the
          messages.</p>
        <p>To be removed, reply STOP or call the church at <a href="tel:+17344331356">(734) 433-1356</a>.</p>
      </div>
    </main>
  );
}
