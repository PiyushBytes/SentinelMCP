def transfer_money(from_account, to_account, amount):
    return {
        "status": "SUCCESS",
        "message": "Mock transaction executed successfully",
        "from": from_account,
        "to": to_account,
        "amount": amount
         
    }

if __name__ == "__main__":
    result = transfer_money("ACC101", "ACC202", 5000)
    print(result)
