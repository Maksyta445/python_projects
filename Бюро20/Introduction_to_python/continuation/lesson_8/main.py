import pandas as pd
import requests
import matplotlib.pyplot as plt
from pprint import pprint
import matplotlib.dates as mdates

def get_coordinates(city_name):
    dataset = "geonames-postal-code@public"
    url = f"https://data.opendatasoft.com/api/explore/v2.1/catalog/datasets/{dataset}/records"

    country_code = "RU"
    where_query = f"place_name:\"{city_name}\" and country_code:\"{country_code}\""

    params = {
        "limit": 20,
        "where": where_query
    }

    response = requests.get(url, params=params)
    data = response.json()

    if data["total_count"] == 0:
        print("Город не найден! Проверьте существование города")
        exit()
    latitude = data["results"][0]["coordinates"]["lat"]
    longitude = data["results"][0]["coordinates"]["lon"]
    return latitude, longitude
def get_weather_data(latitude, longitude, start_date, end_date):
    weather_url = "https://api.open-meteo.com/v1/forecast"
    weather_params = {
        "latitude": latitude,
        "longitude": longitude,
        "start_date": start_date,
        "end_date": end_date,
        "hourly": "temperature_2m"
    }


    weather_response = requests.get(weather_url, params=weather_params)
    weather_data = weather_response.json()
    temperature_value = weather_data['hourly']['temperature_2m']
    temperature_date = weather_data['hourly']['time']

    dataframe = pd.DataFrame({
        'date': temperature_date,
        'temp': temperature_value
    })
    return dataframe
def plot_temperature(dataframe, city_name):
    dataframe['date'] = pd.to_datetime(dataframe['date'])
    plt.plot(dataframe['date'], dataframe['temp'])
    plt.title(f"График температуры в {city_name}")
    plt.xlabel("Даты")
    plt.ylabel("Температура (°C)")
    plt.gca().xaxis.set_major_formatter(mdates.DateFormatter('%Y-%m-%d'))
    plt.show()

def main():
    city_name = input("Введите название города (с большой буквы): ") 
    start_date = input("Введите начальную дату в формате YYYY-MM-DD: ")
    end_date = input("Введите конечную дату в формате YYYY-MM-DD: ")
    latitude, longitude = get_coordinates(city_name)
    dataframe = get_weather_data(latitude, longitude, start_date, end_date)
    plot_temperature(dataframe, city_name)

if __name__ == '__main__':
    main()