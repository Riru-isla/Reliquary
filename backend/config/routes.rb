Rails.application.routes.draw do
  namespace :api do
    namespace :v1 do
      resource :session, only: %i[create destroy]
      resource :me, only: :show, controller: "me"

      # 01 Collection
      resources :games, :factions, :subfactions, except: %i[new edit]
      resources :tags, only: %i[index create update destroy]
      resources :catalog_items, except: %i[new edit] do
        get :pending, on: :collection
      end
      resources :products, except: %i[new edit] do
        post :acquire, on: :member
      end
      resources :product_contents, only: %i[create update destroy]
      resources :owned_items, only: %i[index show create update] do
        post :remove, on: :member
      end
      get "owned_summary", to: "owned_summary#index"
      resource :attention, only: :show, controller: "attention"
      resources :photos, only: %i[show create update destroy]

      # 02 Paint Vault
      resources :paint_brands, :paint_ranges, :paint_types, only: %i[index create update destroy]
      resources :paints, except: %i[new edit]
      resources :paint_stock, only: %i[index create update destroy] do
        post :bought, on: :member
        post :wishlist, on: :collection, action: :add_to_wishlist
      end
      resources :paint_imports, only: %i[index create] do
        get :sample, on: :collection
      end

      # 03 Workbench
      resources :painting_projects, except: %i[new edit] do
        post :items, on: :member, action: :add_items
        get :cover_options, on: :member
      end
      resources :notes, except: %i[new edit]
      resources :armies, except: %i[new edit]
      resources :project_items, only: %i[show update destroy] do
        post :miniatures, on: :member, action: :add_miniatures
      end
      resources :project_miniatures, only: %i[show update destroy] do
        post :status, on: :collection, action: :bulk_status
      end
      resources :schemes, except: %i[new edit] do
        get :missing_paints, on: :member
      end
      resources :scheme_parts, only: %i[create update destroy]
      resources :part_pins, only: %i[create update destroy]
      resources :recipes, except: %i[new edit] do
        get :missing_paints, on: :member
      end

      # Unknown API paths get the standard JSON error instead of an HTML page.
      match "*unmatched", to: "base#route_not_found", via: :all
    end
  end

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check
end
