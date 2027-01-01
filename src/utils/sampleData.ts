import type { RawTransaction, SelfTransferProfile, StatementFile } from '../types';
import { DEFAULT_SELF_TRANSFER_KEYWORDS } from './deduplicator';

export const DEMO_PROFILE: SelfTransferProfile = {
  name: 'Aarav Sharma',
  phones: ['9876543210'],
  upiIds: ['aarav@ybl', 'aarav.sharma@okhdfcbank'],
  keywords: [...DEFAULT_SELF_TRANSFER_KEYWORDS],
  mirrorWindowDays: 2,
};

interface SeedEntry {
  date: string;
  description: string;
  debit?: number;
  credit?: number;
}

const BANK_SEED: SeedEntry[] = [
  // Jan 2026
  { date: '2026-01-01', description: 'NEFT CR-INFOSYS LTD-SALARY JAN 2026', credit: 112500 },
  { date: '2026-01-03', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/JAN', debit: 26000 },
  { date: '2026-01-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-01-06', description: 'UPI/PHONEPE/WALLET LOAD/9876543210', debit: 5000 },
  { date: '2026-01-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 15000 },
  { date: '2026-01-12', description: 'UPI/BESCOM ELECTRICITY BILL', debit: 2140 },
  { date: '2026-01-16', description: 'POS/DMART HYPERMARKET BANGALORE', debit: 4280 },
  { date: '2026-01-24', description: 'IMPS/SLICE PAYMENT/BILL JAN', debit: 9850 },

  // Feb 2026
  { date: '2026-02-01', description: 'NEFT CR-INFOSYS LTD-SALARY FEB 2026', credit: 112500 },
  { date: '2026-02-02', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/FEB', debit: 26000 },
  { date: '2026-02-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-02-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 15000 },
  { date: '2026-02-09', description: 'UPI/SELF TRANSFER/AARAV SHARMA ICICI', debit: 4500 },
  { date: '2026-02-13', description: 'UPI/BESCOM ELECTRICITY BILL', debit: 1980 },
  { date: '2026-02-18', description: 'UPI/PHONEPE/ADD MONEY/aarav@ybl', debit: 6000 },
  { date: '2026-02-23', description: 'UPI/SLICE/REPAYMENT/FEB', debit: 11200 },

  // Mar 2026
  { date: '2026-03-01', description: 'NEFT CR-INFOSYS LTD-SALARY MAR 2026', credit: 112500 },
  { date: '2026-03-03', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/MAR', debit: 26000 },
  { date: '2026-03-06', description: 'UPI/AMAZON PAY INDIA SHOPPING', debit: 5499 },
  { date: '2026-03-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 15000 },
  { date: '2026-03-11', description: 'UPI/PHONEPE/WALLET TOP UP', debit: 4000 },
  { date: '2026-03-14', description: 'POS/INDIGO AIRLINES BLR-DEL', debit: 7850 },
  { date: '2026-03-19', description: 'UPI/CC BILL PAYMENT HDFC MILLENNIA', debit: 8420 },
  { date: '2026-03-25', description: 'IMPS/SLICE PAYMENT/BILL MAR', debit: 8900 },
  { date: '2026-03-31', description: 'INTEREST CREDIT Q4 FY25-26', credit: 1420 },

  // Apr 2026
  { date: '2026-04-01', description: 'NEFT CR-INFOSYS LTD-SALARY APR 2026', credit: 118000 },
  { date: '2026-04-02', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/APR', debit: 27000 },
  { date: '2026-04-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-04-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 18000 },
  { date: '2026-04-12', description: 'UPI/BESCOM ELECTRICITY BILL', debit: 2640 },
  { date: '2026-04-15', description: 'UPI/PHONEPE/TXN-4410283', debit: 5500 }, // pure mirror test (no keyword!)
  { date: '2026-04-22', description: 'UPI/APOLLO PHARMACY MEDICAL', debit: 1320 },
  { date: '2026-04-26', description: 'IMPS/SLICE/AUTO-DEBIT APR', debit: 12450 },

  // May 2026
  { date: '2026-05-01', description: 'NEFT CR-INFOSYS LTD-SALARY MAY 2026', credit: 118000 },
  { date: '2026-05-02', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/MAY', debit: 27000 },
  { date: '2026-05-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-05-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 18000 },
  { date: '2026-05-14', description: 'UPI/FLIPKART SUMMER APPLIANCES', debit: 14999 },
  { date: '2026-05-17', description: 'UPI/PHONEPE/9876543210@ybl', debit: 3500 },
  { date: '2026-05-24', description: 'UPI/BESCOM ELECTRICITY BILL', debit: 3120 },
  { date: '2026-05-27', description: 'IMPS/SLICE PAYMENT/MAY', debit: 7600 },

  // Jun 2026
  { date: '2026-06-01', description: 'NEFT CR-INFOSYS LTD-SALARY JUN 2026', credit: 118000 },
  { date: '2026-06-02', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/JUN', debit: 27000 },
  { date: '2026-06-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 18000 },
  { date: '2026-06-11', description: 'UPI/CULT FIT QUARTERLY GYM', debit: 6999 },
  { date: '2026-06-18', description: 'UPI/TRANSFER TO aarav.sharma@okhdfcbank', debit: 5000 },
  { date: '2026-06-21', description: 'UPI/DMART MONTHLY GROCERIES', debit: 3890 },
  { date: '2026-06-26', description: 'NEFT/SLICE BILL SETTLEMENT', debit: 10350 },
  { date: '2026-06-30', description: 'INTEREST CREDIT Q1 FY26-27', credit: 1580 },

  // Jul 2026
  { date: '2026-07-01', description: 'NEFT CR-INFOSYS LTD-SALARY JUL 2026', credit: 118000 },
  { date: '2026-07-03', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/JUL', debit: 27000 },
  { date: '2026-07-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-07-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 18000 },
  { date: '2026-07-12', description: 'UPI/TRANSFER/REF 77320188', debit: 4500 }, // pure mirror test
  { date: '2026-07-19', description: 'UPI/BESCOM ELECTRICITY BILL', debit: 2290 },
  { date: '2026-07-23', description: 'UPI/NEFT REFUND-AMAZON ORDER', credit: 2199 },
  { date: '2026-07-26', description: 'IMPS/SLICE PAYMENT/JUL', debit: 9100 },

  // Aug 2026
  { date: '2026-08-01', description: 'NEFT CR-INFOSYS LTD-SALARY AUG 2026', credit: 118000 },
  { date: '2026-08-02', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/AUG', debit: 27000 },
  { date: '2026-08-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-08-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 18000 },
  { date: '2026-08-14', description: 'UPI/PHONEPE/WALLET LOAD', debit: 5000 },
  { date: '2026-08-15', description: 'POS/MAKEMYTRIP COORG WEEKEND', debit: 11400 },
  { date: '2026-08-21', description: 'UPI/CC BILL PAYMENT ICICI AMAZON', debit: 6250 },
  { date: '2026-08-26', description: 'IMPS/SLICE PAYMENT/AUG', debit: 8750 },

  // Sep 2026
  { date: '2026-09-01', description: 'NEFT CR-INFOSYS LTD-SALARY SEP 2026', credit: 118000 },
  { date: '2026-09-02', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/SEP', debit: 27000 },
  { date: '2026-09-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-09-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 18000 },
  { date: '2026-09-12', description: 'UPI/DIVIDEND/TCS LTD EQUITY', credit: 3200 },
  { date: '2026-09-17', description: 'UPI/PHONEPE/ADD MONEY', debit: 3000 },
  { date: '2026-09-20', description: 'UPI/BESCOM ELECTRICITY BILL', debit: 2410 },
  { date: '2026-09-26', description: 'UPI/SLICE/REF 9001234', debit: 13200 }, // pure mirror test
  { date: '2026-09-30', description: 'INTEREST CREDIT Q2 FY26-27', credit: 1640 },

  // Oct 2026
  { date: '2026-10-01', description: 'NEFT CR-INFOSYS LTD-SALARY OCT 2026', credit: 118000 },
  { date: '2026-10-02', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/OCT', debit: 27000 },
  { date: '2026-10-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-10-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 18000 },
  { date: '2026-10-14', description: 'UPI/PHONEPE/TOP UP WALLET', debit: 6500 },
  { date: '2026-10-18', description: 'POS/AMAZON GREAT INDIAN SALE', debit: 22490 },
  { date: '2026-10-22', description: 'UPI/DIWALI BONUS/INFOSYS LTD', credit: 45000 },
  { date: '2026-10-26', description: 'IMPS/SLICE PAYMENT/OCT', debit: 14600 },

  // Nov 2026
  { date: '2026-11-01', description: 'NEFT CR-INFOSYS LTD-SALARY NOV 2026', credit: 118000 },
  { date: '2026-11-03', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/NOV', debit: 27000 },
  { date: '2026-11-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-11-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 18000 },
  { date: '2026-11-11', description: 'UPI/BESCOM ELECTRICITY BILL', debit: 2560 },
  { date: '2026-11-16', description: 'UPI/PHONEPE/WALLET LOAD', debit: 4500 },
  { date: '2026-11-24', description: 'UPI/CC BILL PAYMENT HDFC MILLENNIA', debit: 5890 },
  { date: '2026-11-26', description: 'IMPS/SLICE PAYMENT/NOV', debit: 10900 },

  // Dec 2026
  { date: '2026-12-01', description: 'NEFT CR-INFOSYS LTD-SALARY DEC 2026', credit: 118000 },
  { date: '2026-12-02', description: 'UPI/RENT/PRESTIGE APTS LANDLORD/DEC', debit: 27000 },
  { date: '2026-12-05', description: 'UPI/AIRTEL FIBER BROADBAND BILL', debit: 1179 },
  { date: '2026-12-08', description: 'NACH/ZERODHA/NIFTY50 INDEX SIP', debit: 18000 },
  { date: '2026-12-10', description: 'UPI/PHONEPE/9876543210 TOP UP', debit: 5000 },
  { date: '2026-12-14', description: 'UPI/BESCOM ELECTRICITY BILL', debit: 2380 },
  { date: '2026-12-19', description: 'POS/GOA YEAR-END FLIGHT INDIGO', debit: 12650 },
  { date: '2026-12-26', description: 'IMPS/SLICE PAYMENT/DEC', debit: 11800 },
  { date: '2026-12-31', description: 'INTEREST CREDIT Q3 FY26-27', credit: 1715 },

  // Jan 2027 (so "This Month" and "This Quarter" on 2027-01-01 show real data)
  { date: '2027-01-01', description: 'NEFT CR-INFOSYS LTD-SALARY JAN 2027', credit: 118000 },
  { date: '2027-01-01', description: 'UPI/CR/Rahul Verma/rahul.v@okicici/Goa Split Settled', credit: 1850 },
  { date: '2027-01-01', description: 'UPI/PHONEPE/WALLET LOAD JAN', debit: 3000 },
];

const PHONEPE_SEED: SeedEntry[] = [
  // Jan 2026
  { date: '2026-01-06', description: 'Top up from HDFC Bank XX4821', credit: 5000 },
  { date: '2026-01-07', description: 'Paid to Swiggy Instamart', debit: 745 },
  { date: '2026-01-11', description: 'Paid to HPCL Fuel Station', debit: 2200 },
  { date: '2026-01-15', description: 'Paid to Zomato Dining', debit: 1180 },
  { date: '2026-01-22', description: 'Paid to Namma Metro Recharge', debit: 500 },

  // Feb 2026
  { date: '2026-02-18', description: 'Add money via HDFC Bank', credit: 6000 },
  { date: '2026-02-19', description: 'Paid to Blinkit Groceries', debit: 930 },
  { date: '2026-02-20', description: 'Paid to Uber India Rides', debit: 640 },
  { date: '2026-02-25', description: 'Paid to IndianOil Petrol Pump', debit: 2500 },
  { date: '2026-02-27', description: 'Cashback from PhonePe Rewards', credit: 75 },

  // Mar 2026
  { date: '2026-03-11', description: 'Money added from Bank Account', credit: 4000 },
  { date: '2026-03-13', description: 'Paid to BookMyShow Tickets', debit: 980 },
  { date: '2026-03-17', description: 'Paid to Swiggy Food Delivery', debit: 685 },
  { date: '2026-03-22', description: 'Paid to BigBasket Daily', debit: 1420 },
  { date: '2026-03-28', description: 'Paid to Ola Cabs', debit: 485 },

  // Apr 2026 (mirror match 1 day after 2026-04-15 bank debit of ₹5,500)
  { date: '2026-04-16', description: 'Received from HDFC Bank XX4821', credit: 5500 },
  { date: '2026-04-17', description: 'Paid to Zepto Express', debit: 812 },
  { date: '2026-04-19', description: 'Paid to HPCL Fuel Station', debit: 2400 },
  { date: '2026-04-24', description: 'Paid to Third Wave Coffee', debit: 590 },

  // May 2026
  { date: '2026-05-17', description: 'Received from aarav@ybl', credit: 3500 },
  { date: '2026-05-19', description: 'Paid to Zomato Gold Order', debit: 840 },
  { date: '2026-05-21', description: 'Paid to Jio Mobile Prepaid Recharge', debit: 859 },
  { date: '2026-05-28', description: 'Paid to Uber Premier', debit: 720 },

  // Jun 2026
  { date: '2026-06-18', description: 'Credit from HDFC Savings', credit: 5000 },
  { date: '2026-06-20', description: 'Paid to Swiggy Instamart', debit: 1120 },
  { date: '2026-06-23', description: 'Paid to IndianOil Petrol', debit: 2150 },
  { date: '2026-06-29', description: 'Paid to MedPlus Pharmacy', debit: 645 },

  // Jul 2026 (pure mirror match same day as 2026-07-12 bank debit of ₹4,500)
  { date: '2026-07-12', description: 'Deposit from Bank Ref 77320188', credit: 4500 },
  { date: '2026-07-15', description: 'Paid to Blinkit Groceries', debit: 1090 },
  { date: '2026-07-20', description: 'Paid to Rapido Bike Taxi', debit: 245 },
  { date: '2026-07-27', description: 'Paid to HPCL Fuel Station', debit: 2300 },

  // Aug 2026
  { date: '2026-08-14', description: 'Wallet Load from Bank XX4821', credit: 5000 },
  { date: '2026-08-16', description: 'Paid to Coorg Cafe & Bakery', debit: 1450 },
  { date: '2026-08-18', description: 'Paid to Fastag Toll Recharge', debit: 1000 },
  { date: '2026-08-25', description: 'Paid to Swiggy Food', debit: 690 },

  // Sep 2026
  { date: '2026-09-17', description: 'Wallet top up via UPI', credit: 3000 },
  { date: '2026-09-21', description: 'Paid to Zepto Groceries', debit: 915 },
  { date: '2026-09-25', description: 'Paid to Uber India', debit: 520 },
  { date: '2026-09-29', description: 'Cashback Reward Credited', credit: 120 },

  // Oct 2026
  { date: '2026-10-14', description: 'Top up from HDFC Bank XX4821', credit: 6500 },
  { date: '2026-10-16', description: 'Paid to Sweet Bengal Sweets', debit: 1680 },
  { date: '2026-10-20', description: 'Paid to HPCL Fuel Station', debit: 2600 },
  { date: '2026-10-28', description: 'Paid to Zomato Dining', debit: 1340 },

  // Nov 2026
  { date: '2026-11-16', description: 'Add money via HDFC Bank', credit: 4500 },
  { date: '2026-11-18', description: 'Paid to Swiggy Instamart', debit: 1020 },
  { date: '2026-11-22', description: 'Paid to Namma Metro', debit: 500 },
  { date: '2026-11-28', description: 'Paid to Jio Recharge', debit: 859 },

  // Dec 2026
  { date: '2026-12-11', description: 'Received from HDFC XX4821 (1-day mirror)', credit: 5000 },
  { date: '2026-12-12', description: 'Paid to Blinkit Groceries', debit: 1150 },
  { date: '2026-12-18', description: 'Paid to IndianOil Fuel', debit: 2450 },
  { date: '2026-12-22', description: 'Paid to Uber Airport Drop', debit: 980 },
  { date: '2026-12-24', description: 'UPI/DR/Rahul Verma/rahul.v@okicici/Dinner Split', debit: 1850 },
  { date: '2026-12-26', description: 'UPI/CR/Ananya Nair/ananya@ybl/Movie Tickets', credit: 1200 },
  { date: '2026-12-29', description: 'Paid to Third Wave Coffee', debit: 460 },
  { date: '2026-12-29', description: 'Paid to Third Wave Coffee', debit: 460 }, // accidental duplicate charge demo

  // Jan 2027
  { date: '2027-01-01', description: 'Wallet Load from HDFC Bank XX4821', credit: 3000 },
  { date: '2027-01-01', description: 'Paid to Blue Tokai Coffee Roasters', debit: 420 },
];

const SLICE_SEED: SeedEntry[] = [
  // Jan 2026
  { date: '2026-01-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-01-10', description: 'MYNTRA FASHION APPAREL', debit: 3499 },
  { date: '2026-01-14', description: 'STARBUCKS KORAMANGALA', debit: 780 },
  { date: '2026-01-18', description: 'APPLE.COM/BILL ICLOUD', debit: 219 },
  { date: '2026-01-20', description: 'DECATHLON SPORTS INDIA', debit: 4703 },
  { date: '2026-01-25', description: 'Slice Bill Payment Received (IMPS)', credit: 9850 },

  // Feb 2026
  { date: '2026-02-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-02-11', description: 'AMAZON.IN ELECTRONICS', debit: 6890 },
  { date: '2026-02-14', description: 'TOIT BREWPUB INDIRANAGAR', debit: 2850 },
  { date: '2026-02-18', description: 'SPOTIFY INDIA PREMIUM', debit: 119 },
  { date: '2026-02-21', description: 'URBAN COMPANY HOME CLEAN', debit: 692 },
  { date: '2026-02-24', description: 'Repayment Received from Bank', credit: 11200 },

  // Mar 2026
  { date: '2026-03-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-03-10', description: 'NYKAA PERSONAL CARE', debit: 1890 },
  { date: '2026-03-15', description: 'AIRBNB STAY PONDICHERRY', debit: 5890 },
  { date: '2026-03-20', description: 'SWIGGY DINEOUT', debit: 471 },
  { date: '2026-03-26', description: 'Slice Bill Payment Received', credit: 8900 },

  // Apr 2026
  { date: '2026-04-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-04-09', description: 'IKEA NAGASANDRA HOME', debit: 8450 },
  { date: '2026-04-16', description: 'AMAZON PRIME RENEWAL', debit: 1499 },
  { date: '2026-04-21', description: 'ZOMATO GOLD DINING', debit: 1852 },
  { date: '2026-04-27', description: 'Auto-Debit Settlement from HDFC', credit: 12450 },

  // May 2026
  { date: '2026-05-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-05-12', description: 'LENSKART EYEWEAR', debit: 3490 },
  { date: '2026-05-18', description: 'BOOKMYSHOW CONCERT PASS', debit: 2600 },
  { date: '2026-05-22', description: 'APPLE.COM/BILL ICLOUD', debit: 219 },
  { date: '2026-05-24', description: 'UBER INTERCITY', debit: 642 },
  { date: '2026-05-28', description: 'Slice Payment Received', credit: 7600 },

  // Jun 2026
  { date: '2026-06-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-06-13', description: 'CROMA DIGITAL ACCESSORIES', debit: 6190 },
  { date: '2026-06-19', description: 'SOCIAL CHURCH STREET', debit: 2340 },
  { date: '2026-06-22', description: 'SPOTIFY INDIA PREMIUM', debit: 119 },
  { date: '2026-06-24', description: 'BIGBASKET SPECIALTY', debit: 1052 },
  { date: '2026-06-27', description: 'NEFT Bill Settlement Credited', credit: 10350 },

  // Jul 2026
  { date: '2026-07-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-07-11', description: 'MYNTRA MONSOON FOOTWEAR', debit: 4299 },
  { date: '2026-07-18', description: 'PHARMEASY CHECKUP', debit: 1999 },
  { date: '2026-07-21', description: 'MTR RESTAURANT', debit: 1180 },
  { date: '2026-07-24', description: 'YOUTUBE PREMIUM', debit: 149 },
  { date: '2026-07-25', description: 'APPLE.COM/BILL ICLOUD', debit: 219 },
  { date: '2026-07-26', description: 'UNIQLO APPAREL', debit: 605 },
  { date: '2026-07-27', description: 'Slice Payment Credited (IMPS)', credit: 9100 },

  // Aug 2026
  { date: '2026-08-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-08-10', description: 'FLIPKART HOME DESK LAMP', debit: 2890 },
  { date: '2026-08-17', description: 'COORG HOMESTAY DINING', debit: 3250 },
  { date: '2026-08-22', description: 'STARBUCKS AIRPORT', debit: 840 },
  { date: '2026-08-24', description: 'APPLE.COM/BILL ICLOUD', debit: 219 },
  { date: '2026-08-25', description: 'SWIGGY INSTAMART', debit: 902 },
  { date: '2026-08-28', description: 'Slice Payment Received', credit: 8750 },

  // Sep 2026 (2-day mirror match after 2026-09-26 bank debit of ₹13,200)
  { date: '2026-09-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-09-09', description: 'NIKE STORE BRIGADE ROAD', debit: 8995 },
  { date: '2026-09-16', description: 'RAMESHWARAM CAFE', debit: 920 },
  { date: '2026-09-22', description: 'DECATHLON CYCLING GEAR', debit: 2636 },
  { date: '2026-09-28', description: 'UPI Receipt Ref 9001234', credit: 13200 },

  // Oct 2026
  { date: '2026-10-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-10-12', description: 'FABINDIA FESTIVE KURTAS', debit: 6450 },
  { date: '2026-10-19', description: 'PEPPERFRY DECOR', debit: 5290 },
  { date: '2026-10-23', description: 'THIRD WAVE COFFEE', debit: 960 },
  { date: '2026-10-25', description: 'APPLE.COM/BILL ICLOUD', debit: 219 },
  { date: '2026-10-25', description: 'ZOMATO FESTIVE DINNER', debit: 1032 },
  { date: '2026-10-27', description: 'Slice Bill Payment Received', credit: 14600 },

  // Nov 2026
  { date: '2026-11-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-11-12', description: 'CROMA BLUETOOTH SPEAKER', debit: 5990 },
  { date: '2026-11-19', description: 'ZARA ORION MALL', debit: 3490 },
  { date: '2026-11-23', description: 'SPOTIFY INDIA PREMIUM', debit: 119 },
  { date: '2026-11-25', description: 'APPLE.COM/BILL ICLOUD', debit: 219 },
  { date: '2026-11-25', description: 'BOOKMYSHOW IMAX', debit: 433 },
  { date: '2026-11-27', description: 'Repayment Received (IMPS)', credit: 10900 },

  // Dec 2026
  { date: '2026-12-04', description: 'NETFLIX.COM MUMBAI', debit: 649 },
  { date: '2026-12-11', description: 'GOA RESORT BOOKING ADVANCE', debit: 7200 },
  { date: '2026-12-17', description: 'AMAZON.IN TRAVEL GEAR', debit: 2680 },
  { date: '2026-12-21', description: 'BURMA BURMA RESTAURANT', debit: 1271 },
  { date: '2026-12-27', description: 'Slice Payment Credited (IMPS)', credit: 11800 },

  // Jan 2027
  { date: '2027-01-01', description: 'BLINKIT NEW YEAR ESSENTIALS', debit: 685 },
];

function materialize(
  seed: SeedEntry[],
  fileId: string,
  fileName: string,
  source: RawTransaction['source'],
): RawTransaction[] {
  return seed.map((entry, idx) => ({
    id: `${fileId}-${idx}`,
    fileId,
    fileName,
    source,
    date: entry.date,
    description: entry.description,
    debit: entry.debit ?? 0,
    credit: entry.credit ?? 0,
    originalRowIndex: idx + 1,
    rawDateText: entry.date,
  }));
}

export function buildSampleDataset(): {
  files: StatementFile[];
  transactions: RawTransaction[];
  profile: SelfTransferProfile;
} {
  const now = Date.now();
  const bankTxns = materialize(
    BANK_SEED,
    'demo-hdfc-bank',
    'HDFC_Savings_2026_Statement.xlsx',
    'bank',
  );
  const phonePeTxns = materialize(
    PHONEPE_SEED,
    'demo-phonepe-wallet',
    'PhonePe_Statement_2026.pdf',
    'phonepe',
  );
  const sliceTxns = materialize(
    SLICE_SEED,
    'demo-slice-card',
    'Slice_Transactions_2026.csv',
    'slice',
  );

  const files: StatementFile[] = [
    {
      id: 'demo-hdfc-bank',
      name: 'HDFC_Savings_2026_Statement.xlsx',
      size: 48240,
      fileType: 'xlsx',
      source: 'bank',
      uploadedAt: now,
      status: 'parsed',
      transactionCount: bankTxns.length,
      parseMethod: 'demo',
    },
    {
      id: 'demo-phonepe-wallet',
      name: 'PhonePe_Statement_2026.pdf',
      size: 162880,
      fileType: 'pdf',
      source: 'phonepe',
      uploadedAt: now,
      status: 'parsed',
      transactionCount: phonePeTxns.length,
      parseMethod: 'demo',
    },
    {
      id: 'demo-slice-card',
      name: 'Slice_Transactions_2026.csv',
      size: 18420,
      fileType: 'csv',
      source: 'slice',
      uploadedAt: now,
      status: 'parsed',
      transactionCount: sliceTxns.length,
      parseMethod: 'demo',
    },
  ];

  return {
    files,
    transactions: [...bankTxns, ...phonePeTxns, ...sliceTxns],
    profile: {
      ...DEMO_PROFILE,
      phones: [...DEMO_PROFILE.phones],
      upiIds: [...DEMO_PROFILE.upiIds],
      keywords: [...DEMO_PROFILE.keywords],
    },
  };
}
