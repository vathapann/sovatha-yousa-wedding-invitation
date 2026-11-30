-- Guest-list spreadsheets carry two columns: A = how the guest is addressed
-- (លោក, លោកស្រី, Mr., គ្រួសារ …), B = the name. The prefix is kept apart so
-- the personal link is built from the name alone (/i/<slug>/sok-dara) while
-- the greeting still reads "លោក សុខ ដារ៉ា". NULL for one-column uploads.
ALTER TABLE guests ADD COLUMN prefix TEXT;
