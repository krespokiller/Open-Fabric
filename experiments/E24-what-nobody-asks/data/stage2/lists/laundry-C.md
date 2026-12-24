1. How is `ready_by` set for each order: how many days after `drop_off`, does express change it, and are Sundays skipped when counting?
2. What happens to a `ready` order that the customer never collects: does the storage charge keep growing, and after how long do we give the clothes up or dispose of them?
3. What happens to a `booked` order whose `drop_off` day has passed without it being received: does it stay booked, get cancelled automatically, or something else? Who gets money back in that case?
4. For the monthly sales report, which orders count: those with a drop-off day in that month, those collected in that month, or those whose last step fell in that month? Do cancelled orders count, given that a customer cancellation can keep 50% of the price in revenue?
5. Are there days we close during the week, such as public holidays that fall Monday to Saturday, and should bookings and counter steps be refused on those days?
6. Besides spaces, which differences in the phone number should count as the same phone: dashes, brackets, a leading `+` or country code, a leading `0`?
7. For the 30 free days after an order is ready, is the first charged day the 31st day after the ready day or the 30th? Do Sundays and other days we are closed count as days?
8. For the 100-piece limit on a drop-off day, do we count the pieces as booked, or the pieces as they stand after receiving, which can be more or fewer?
9. Which days may staff give as the `day` of a step: may it be before the `drop_off` day, before the booking day, or in the future? Is there an earliest or latest day?
10. Should the rule that the member of staff who received an order cannot mark it ready also apply to marking it collected? What should happen when only one member of staff is on shift?
11. When a customer cancels before the `drop_off` day and gets 50% back, is the 50% calculated on `total_minor` or on `charged_minor`, which can differ after a receive? What happens to the 50% we keep?
12. For the `Idempotency-Key`: what should happen when the same key comes with a different amount or different lines; when the first call was refused, should a repeat with the same key be refused again or run now; and how long is a key remembered?
13. When `offered` is false for a service, what does that stop: new bookings only, or also receiving lines of that service on orders already booked?
14. When staff create a customer with a phone number that is already in use, should the counter get the existing customer back, or should it be refused?
15. Can a receive set a line's quantity to 0 to remove it, and can an order end up with no lines at all?
16. Does the first collection itself count as a collected order, so that a customer whose first collection takes their balance below zero may go down to -2000, or does that allowance start only after that collection?
17. Can a customer book for today until any hour of the day, or is there a cut-off time after which same-day drop-off is refused?
18. Is the 50000 limit on a top-up checked against the balance after the 10% gift is added, and does the limit also apply to the back office's top-ups over 20000?
19. Does a customer's own order list leave out cancelled orders too, or does only the staff's day list leave them out?
20. Can a customer change a booked order (its lines or its `drop_off` day) other than by cancelling it and booking again?
