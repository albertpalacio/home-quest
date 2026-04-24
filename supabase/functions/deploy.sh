#!/bin/bash

# Deploy the parse-inspection-report Edge Function to Supabase
# Make sure you're logged in: supabase login

cd "$(dirname "$0")"

# Deploy the function
echo "Deploying parse-inspection-report Edge Function..."
npx supabase functions deploy parse-inspection-report

if [ $? -eq 0 ]; then
  echo "✅ Edge Function deployed successfully!"
  echo ""
  echo "The function is now available at:"
  echo "https://<project-ref>.supabase.co/functions/v1/parse-inspection-report"
else
  echo "❌ Deployment failed. Make sure you:"
  echo "1. Have Supabase CLI installed: npm install -g @supabase/cli"
  echo "2. Are logged in: supabase login"
  echo "3. Have set the correct project: supabase projects list"
fi
