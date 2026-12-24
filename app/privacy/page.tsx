import { Breadcrumbs } from '@/components/Breadcrumbs';

export const metadata = { title: 'Privacy — SKYPARK CAFE' };

const UPDATED = '25 December 2026';

export default function PrivacyPage() {
  return (
    <main className="app dish">
      <header className="dish__bar">
        <Breadcrumbs trail={[{ label: 'Home', href: '/' }, { label: 'Privacy' }]} />
      </header>
      <article className="legal">
        <h1>Privacy policy</h1>
        <p className="legal__updated">Last updated {UPDATED}</p>
        <p>
          This is how Skypark Cafe (Banjara Hills, Hyderabad) handles your information when you use this menu and
          ordering app at app.skyparkcafe.in. We follow India&apos;s Digital Personal Data Protection Act, 2023: we
          collect only what we need, tell you why, and let you remove it.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li><strong>Without signing in, only if you tap &ldquo;Yes, personalise&rdquo;:</strong> a random ID stored in a cookie on your phone, the dishes you look at, favourite, order and rate, and your visit count. No name or number.</li>
          <li><strong>If you sign in with Google:</strong> your name, email address and profile photo from Google, so your history and loyalty card follow you to any phone. We never see your Google password.</li>
          <li><strong>Your profile, for the loyalty card:</strong> first and last name, birthday (day and month, no year), gender, mobile number and Instagram name (we ask new members to follow @skyparkcafe). Optional: whether you want offers by SMS / WhatsApp, diet, allergies, wedding anniversary (day and month) and how you found us.</li>
          <li><strong>Checking your number:</strong> we check whether your number is on WhatsApp; no message is sent. If it isn&rsquo;t, we text you a one-time code.</li>
          <li><strong>Orders and payments:</strong> what your table orders, the bill, and the payment status. If you type a name or mobile number when ordering, it goes with the order to the kitchen.</li>
          <li><strong>Your location, when ordering:</strong> we may ask your phone for its location to check you are at the cafe. We check it once and don&rsquo;t save it; your phone just remembers for 3 hours that it passed. You can use a code from our staff instead.</li>
          <li><strong>Past orders on your phone:</strong> bills from orders you make in the app (up to the last 3) are saved in this browser so you can look at them again. Remove them any time on <a href="/orders">My past orders</a>.</li>
          <li><strong>Loyalty card:</strong> how much you have paid through the app, cups, gifts and rewards. The back of your card shows your name and birthday (day and month) from your profile; social handles are optional. A card photo stays on your phone and is never uploaded.</li>
          <li><strong>Reviews and the AI waiter:</strong> reviews you submit, and your chats with the AI waiter (with your first name if signed in, and any 👍/👎 you give). Our team reads chats to improve the waiter; they are deleted after 90 days, or straight away if you ask us to forget you.</li>
          <li><strong>Shoutouts:</strong> what you post on the home page wall is public, with your first name if you are signed in, or your table number if not. It shows for 24 hours and is deleted after 7 days. We also note the table, and staff can hide a message.</li>
          <li><strong>Loyalty members, only if you say yes to &ldquo;get to know you&rdquo;:</strong> your visits (day, time, table, what the table ordered, the bill and what you paid in the app), which dishes were yours and who you came with, if you tell us, and the habits we work out from them, such as your usual day and dish.</li>
          <li><strong>Food needs:</strong> choices like &ldquo;low sugar&rdquo;, each saved only when you pick it or say yes. We don&rsquo;t keep health conditions in your profile, though anything you type to the AI waiter stays in that chat for up to 90 days.</li>
          <li><strong>Waiter memory (only if you say yes):</strong> short notes the AI waiter learns from your chats, like tastes, habits and feedback, so it can suggest better next time. See, delete or switch it off any time at <a href="/memory">What I remember</a>. Switching it off deletes them.</li>
        </ul>

        <h2>Why we use it</h2>
        <ul>
          <li>To take your order, send it to our kitchen and produce your bill.</li>
          <li>To suggest dishes that fit your taste, show &ldquo;last time you had&rdquo; and &ldquo;order again&rdquo;.</li>
          <li>To run the loyalty card and give you rewards, including a birthday and anniversary treat.</li>
          <li>To invite members back at a good time, such as a birthday or when a gift is close, using their visits. Only if you said yes to offers, at most two messages a month, and never based on your food needs.</li>
          <li>To send you offers and event news, only if you ticked that box. Untick it any time.</li>
          <li>To warn you about dishes that contain an allergy you told us about.</li>
          <li>To understand which dishes guests like, in totals, so we can improve the menu.</li>
        </ul>
        <p>We do not sell your information or use it for advertising.</p>

        <h2>Who else handles it</h2>
        <ul>
          <li><strong>PetPooja</strong>, our billing system: your order and bill.</li>
          <li><strong>Razorpay</strong>: processes card, UPI and netbanking payments. We never see or store your card details.</li>
          <li><strong>Google</strong>: only when you choose to sign in with Google.</li>
          <li><strong>Amazon Web Services</strong> (Mumbai region): hosts this app and stores the data above. AWS also sends our SMS codes.</li>
          <li><strong>WhatsApp</strong>: we check whether your number has WhatsApp, without messaging you.</li>
          <li><strong>Amazon Web Services (Bedrock, Mumbai)</strong>: runs the AI waiter inside India, on an AI model hosted by AWS (such as Kimi by Moonshot AI, or models from Anthropic or OpenAI). It receives your question, a short summary of your taste and, if you are signed in, your first name, diet, allergies, visit habits, food needs and what the waiter remembers. Never your email or number. Requests are not used to train the model.</li>
        </ul>

        <h2>How long we keep it</h2>
        <p>
          Your profile stays until you remove it. Order and payment records are kept as long as the law requires
          for billing and tax.
        </p>

        <h2>Your choices</h2>
        <ul>
          <li><strong>Remove your profile:</strong> tap &ldquo;Stop personalising and forget me on this phone&rdquo; at the bottom of the home page. This deletes your profile, its history and loyalty card.</li>
          <li><strong>Loyalty members:</strong> see and delete your visits, food needs and waiter memory, or turn offers off, at <a href="/memory">What we know about you</a>.</li>
          <li><strong>Sign out:</strong> signing out of Google only makes this phone forget you; your profile stays on your account.</li>
          <li><strong>Say no:</strong> you can use the menu and order without personalising or signing in.</li>
          <li>To see, correct or delete anything else we hold, or to raise a concern, ask our staff at the cafe and we will respond within 30 days.</li>
        </ul>

        <h2>Cookies</h2>
        <p>
          We use a few cookies to remember your choice about personalising, your profile ID, your sign-in,
          that you were at the cafe when ordering, and the owner&apos;s login. We do not use advertising or tracking cookies.
        </p>

        <h2>Changes</h2>
        <p>If we change this policy we will update the date at the top of this page.</p>
      </article>
    </main>
  );
}
