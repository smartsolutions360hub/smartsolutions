SMART SOLUTIONS WEBSITE — SETUP GUIDE
=====================================

PACKAGE FILES
-------------
index.html     Main website layout
style.css      Red and black responsive design
script.js      Website, product, purchase, feedback and admin logic
config.js      Supabase project URL and public anon/publishable key
SETUP.sql      Database tables, security policies and storage bucket
README.txt     This guide

1) CREATE YOUR SUPABASE PROJECT
-------------------------------
1. Open https://supabase.com/ and create a project.
2. Open SQL Editor in your project.
3. Open SETUP.sql from this package, copy all SQL and run it.
4. Go to Project Settings > API (or Connect) and copy:
   - Project URL
   - anon / publishable key
5. Open config.js and replace the two placeholder values.
   Do not use the secret/service_role key.

2) CREATE ADMIN LOGIN
---------------------
1. In Supabase, open Authentication > Users.
2. Add a user with an email and a strong password.
3. Use that email/password in the website Admin Login.
4. Do not place your admin password in index.html, script.js or config.js.

IMPORTANT SECURITY NOTE:
The included starter SQL permits authenticated Supabase users to manage the admin tables.
For a live commercial website, restrict admin access to a verified admin account using
a server-side role/claim policy before inviting any other authenticated users.
Never enable public table reads for orders or feedback.

3) RUN THE WEBSITE
------------------
For a quick local preview, open index.html in a modern browser.
For best results, use VS Code > Live Server or deploy the complete folder to HTTPS hosting.
Upload all six files to the same website folder. Keep filenames unchanged.

4) ADMIN DASHBOARD
------------------
Open the website > Admin Login.
After login, use these sections:

WEBSITE CONTENT
- Change website name, headline and description.
- Upload a circular logo (SVG, PNG, JPG or WebP).
- Upload the payment QR image.
- Add hero banner images or MP4/WebM videos.

PRODUCTS
- Add product name, description, selling price and offer price.
- Upload product image.
- Add the Google Drive download URL.
- Edit or hide products.

ORDERS
- Customers submit their name, mobile number and payment UTR. The site creates an order code without exposing the private orders table.
- Verify the payment in your UPI/bank account before approving.
- Approve only after confirming payment. The product's saved Drive link is used.
- Customers can enter their order code in "Already placed an order?" to access the approved download.
- If no product Drive link is saved, the dashboard asks for a link during approval.

FEEDBACK
- Read customer feedback in the dashboard.

5) PAYMENT AND DOWNLOAD WORKFLOW
--------------------------------
This package does not connect to a payment gateway and cannot independently verify a UPI
payment. It displays your uploaded QR code, collects the transaction reference, and lets
the administrator verify the transaction manually. Only approve after verification.
For automatic payment confirmation, integrate a payment provider on a trusted server.

Google Drive:
- Set the correct sharing/download permissions for each product file.
- Use a link that your intended customers can access.
- A public Drive link can be forwarded by a customer; it is not DRM or copy protection.

6) PRIVACY AND SECURITY
----------------------
- The browser uses only the Supabase anon/publishable key.
- Never publish service_role keys, passwords, private API keys or bank credentials.
- Do not store payment card details.
- Public website content and uploaded assets are visible to visitors.
- Feedback and order details are intended for administrator access.
- The sample admin SQL is a starter. Add a server-verified admin role policy before
  production if more than one authenticated account can exist in the project.
- Download links are delivered after manual approval; Google Drive link permissions
  still apply.
- Provide your own privacy policy, terms, refund policy and contact details before launch.

7) TROUBLESHOOTING
------------------
"Connect Supabase..." message:
- Confirm config.js has the correct project URL and anon/publishable key.
- Check that SETUP.sql ran without errors.
- Refresh the page.

Admin login fails:
- Confirm the user exists in Supabase Authentication > Users.
- Check the email/password and that email confirmation requirements are satisfied.

Upload fails:
- Confirm the site-assets bucket exists.
- Check Storage policies from SETUP.sql.
- Ensure the file is within the 50 MB limit and uses an allowed type.

Products or slides do not show:
- Confirm rows are marked is_active = true.
- Check browser console and Supabase API logs.

END
